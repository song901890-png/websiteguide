// 내부 링크 규칙 한곳 모음
// - 블로그 '관련 글'을 주제가 가까운 순서로 고릅니다.
// - 블로그 본문 문단에 문맥 링크를 자동으로 겁니다 (글당 최대 3개).
// - 분야(카테고리) 페이지의 관련 칼럼·관련 분야를 고릅니다.
// 예약 글(아직 공개 전)로는 절대 링크하지 않습니다.
import { INITIAL_BLOG_POSTS, type BlogPost } from './blogPosts';

const PUBLISHED_SLUGS = new Set(INITIAL_BLOG_POSTS.map((p) => p.slug));

/** /blog/slug/ 주소라면 공개된 글인지 확인합니다. 블로그 글이 아니면 항상 true */
export function isLinkable(url: string): boolean {
  const m = url.match(/^\/blog\/([^/]+)\/$/);
  return m ? PUBLISHED_SLUGS.has(m[1]) : true;
}

/** 링크 목록에서 아직 공개되지 않은 블로그 글을 뺍니다 */
export function publishedLinks<T extends { url: string }>(links: T[]): T[] {
  return links.filter((l) => isLinkable(l.url));
}

/* ------------------------------------------------------------------ */
/* 분야별 주제어 — 관련 글·분야 페이지 칼럼을 고를 때 씁니다            */
/* ------------------------------------------------------------------ */
export const CATEGORY_TERMS: Record<string, string[]> = {
  portal: ['검색', '포털', '와이파이', 'DNS', '즐겨찾기', '사이트 주소', '주소모음', '링크모음'],
  public: ['정부24', '홈택스', '공공', '연말정산', '택배', '우체국', '건강보험', '환급'],
  finance: ['은행', '금융', '카드', '계좌', '고객센터', '보이스피싱'],
  ott: ['OTT', '넷플릭스', '티빙', '구독', '영상'],
  ai: ['AI', 'ChatGPT', 'Claude', 'Gemini', '딥보이스'],
  shopping: ['쇼핑', '직구', '쿠팡', '중고거래', '구매', '관부가세', '판매처'],
  webtoon: ['웹툰', '만화'],
  sports: ['스포츠', '중계', 'KBO', '축구'],
  community: ['커뮤니티', '메신저', '단체방', '댓글', '링크', '청첩장'],
  news: ['뉴스', '언론'],
  education: ['EBS', '강의', '교육', '학습', 'K-MOOC'],
  crypto: ['코인', '가상자산', '거래소', '지갑'],
};

/** 분야 페이지에서 함께 보여 줄 관련 분야 (id 기준) */
export const RELATED_CATEGORIES: Record<string, string[]> = {
  portal: ['ai', 'news', 'community'],
  public: ['finance', 'education', 'shopping'],
  finance: ['crypto', 'public', 'shopping'],
  ott: ['sports', 'webtoon', 'ai'],
  ai: ['education', 'portal', 'ott'],
  shopping: ['finance', 'community', 'public'],
  webtoon: ['ott', 'community', 'education'],
  sports: ['ott', 'news', 'community'],
  community: ['news', 'webtoon', 'portal'],
  news: ['portal', 'sports', 'community'],
  education: ['ai', 'public', 'portal'],
  crypto: ['finance', 'news', 'ai'],
};

function postText(p: BlogPost): { head: string; body: string } {
  return {
    head: `${p.title} ${p.seoKeywords.join(' ')}`,
    body: `${p.summary} ${p.sections.map((s) => s.heading + ' ' + s.paragraphs.join(' ')).join(' ')}`,
  };
}

function termHits(text: string, terms: string[]): number {
  return terms.reduce((n, t) => n + (text.includes(t) ? 1 : 0), 0);
}

/** 글이 각 분야와 얼마나 가까운지 점수 (제목·키워드 2점, 본문 1점) */
function topicVector(p: BlogPost): Record<string, number> {
  const { head, body } = postText(p);
  const v: Record<string, number> = {};
  for (const [cat, terms] of Object.entries(CATEGORY_TERMS)) {
    v[cat] = termHits(head, terms) * 2 + termHits(body, terms);
  }
  return v;
}

const byRecent = (a: BlogPost, b: BlogPost) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

/** 블로그 글 아래 '함께 읽으면 좋은 글' — 주제가 가까운 공개 글 */
export function getRelatedPosts(post: BlogPost, limit = 4): BlogPost[] {
  const base = topicVector(post);
  const kw = new Set(post.seoKeywords);
  const scored = INITIAL_BLOG_POSTS.filter((p) => p.slug !== post.slug).map((p) => {
    const v = topicVector(p);
    let score = 0;
    if (p.targetCategoryId === post.targetCategoryId) score += 6;
    if (p.category === post.category) score += 2;
    score += p.seoKeywords.filter((k) => kw.has(k)).length * 3;
    for (const cat of Object.keys(base)) score += Math.min(base[cat], v[cat]);
    return { p, score };
  });
  scored.sort((a, b) => b.score - a.score || byRecent(a.p, b.p));
  return scored.slice(0, limit).map((s) => s.p);
}

/** 분야 페이지의 관련 칼럼 — 해당 분야를 겨냥한 글 + 분야 주제어가 많이 나오는 글 */
export function getCategoryPosts(categoryId: string, limit = 4): BlogPost[] {
  const scored = INITIAL_BLOG_POSTS.map((p) => {
    let score = topicVector(p)[categoryId] || 0;
    if (p.targetCategoryId === categoryId) score += 10;
    return { p, score };
  }).filter((s) => s.score > 0);
  scored.sort((a, b) => b.score - a.score || byRecent(a.p, b.p));
  const picked = scored.slice(0, limit).map((s) => s.p);
  if (picked.length < 2) {
    for (const p of [...INITIAL_BLOG_POSTS].sort(byRecent)) {
      if (picked.length >= 2) break;
      if (!picked.includes(p)) picked.push(p);
    }
  }
  return picked;
}

/* ------------------------------------------------------------------ */
/* 블로그 본문 자동 문맥 링크                                           */
/* ------------------------------------------------------------------ */
/** 위에 있을수록 먼저 적용됩니다. phrases 중 하나가 문단에 처음 나오는 곳에 링크를 겁니다. */
const CONTEXT_RULES: { phrases: string[]; url: string }[] = [
  // 블로그 글 (공개된 글만 실제로 링크됨)
  { phrases: ['가짜 고객센터', '공식 고객센터', '고객센터 번호', '고객센터', '보이스피싱', '대표번호'], url: '/blog/fake-customer-center-official-contact-guide/' },
  { phrases: ['공용 와이파이', '무료 와이파이'], url: '/blog/public-wifi-safe-use-checklist/' },
  { phrases: ['홈캠', '베이비캠'], url: '/blog/home-camera-hacking-prevention-settings/' },
  { phrases: ['DNS'], url: '/blog/dns-connection-error-cloudflare-doh-setup-guide/' },
  { phrases: ['택배 스미싱', '택배 문자', '주소 불일치', '스미싱'], url: '/blog/parcel-address-mismatch-smishing-guide/' },
  { phrases: ['가짜 은행 앱', '가짜 금융 앱', '금융 앱', '원격제어', 'APK', '앱 스토어'], url: '/blog/fake-banking-app-official-install-check/' },
  { phrases: ['사칭 쇼핑몰', '가짜 쇼핑몰', '계좌이체', '계좌 이체', '쇼핑몰'], url: '/blog/fake-shopping-mall-verification-5-steps/' },
  { phrases: ['안전결제', '중고거래'], url: '/blog/secondhand-fake-safe-payment-link-scam/' },
  { phrases: ['가상자산 거래소', '거래소 사칭'], url: '/blog/crypto-exchange-phishing-registered-check/' },
  { phrases: ['연말정산', '홈택스'], url: '/blog/year-end-tax-settlement-hometax-safety/' },
  { phrases: ['청첩장', '부고 문자', '연하장'], url: '/blog/mobile-invitation-greeting-card-smishing/' },
  { phrases: ['딥보이스', '가족 사칭', '자녀 사칭'], url: '/blog/family-impersonation-messenger-deepvoice-phishing/' },
  { phrases: ['관부가세', '통관'], url: '/blog/overseas-purchase-customs-unpaid-sms-scam/' },
  { phrases: ['불법 웹툰'], url: '/blog/illegal-webtoon-site-risks-official-platforms/' },
  { phrases: ['결제에 실패', '결제 실패'], url: '/blog/ott-payment-failed-phishing-email-guide/' },
  { phrases: ['환급금', '정부기관 사칭', '사칭 문자'], url: '/blog/public-gov-portal-smishing-prevention-guide/' },
  { phrases: ['AI 도구'], url: '/blog/ai-tools-official-sites-safe-use-guide/' },
  { phrases: ['자동 결제', '무료 체험', '구독 해지', '구독'], url: '/blog/ott-and-ai-subscription-comparison-checklist-2026/' },
  { phrases: ['공식 중계', '중계 사이트', '알림 허용'], url: '/blog/official-sports-streaming-schedule-safety-guide/' },
  { phrases: ['단축 URL'], url: '/blog/check-link-before-click-short-url/' },
  { phrases: ['최신주소', '최신 주소', '우회 주소', '새 주소'], url: '/blog/latest-address-notice-scam-warning/' },
  { phrases: ['즐겨찾기'], url: '/blog/browser-bookmark-link-collection-guide/' },
  { phrases: ['도메인 철자', '검색 광고'], url: '/blog/official-site-address-verify-5-ways/' },
  // 사이트 핵심 페이지
  { phrases: ['주소모음', '링크모음'], url: '/' },
  { phrases: ['사물인터넷', 'IoT'], url: '/internet-of-things/' },
  { phrases: ['피싱 사이트', '사칭 사이트', '피싱', '주소창'], url: '/address-verification/' },
  { phrases: ['선정 기준'], url: '/selection-criteria/' },
  // 분야 페이지
  { phrases: ['오픈마켓', '쿠팡'], url: '/category/shopping/' },
  { phrases: ['넷플릭스', '티빙', 'OTT'], url: '/category/ott/' },
  { phrases: ['ChatGPT', 'Gemini'], url: '/category/ai-tools/' },
  { phrases: ['업비트'], url: '/category/crypto/' },
  { phrases: ['K-MOOC', 'EBS'], url: '/category/education/' },
  { phrases: ['KBO', 'K리그'], url: '/category/sports/' },
  { phrases: ['언론사'], url: '/category/news/' },
  { phrases: ['정부24', '홈택스'], url: '/category/public/' },
  { phrases: ['금융회사'], url: '/category/finance/' },
  { phrases: ['포털'], url: '/category/search/' },
];

export const MAX_CONTEXT_LINKS = 3;

export type Segment = { text: string; href?: string };

/** 블로그 섹션 문단을 [일반 글자 / 링크] 조각으로 나눕니다 */
export function linkifySections(post: BlogPost): { heading: string; paragraphs: Segment[][] }[] {
  const self = `/blog/${post.slug}/`;
  const used = new Set<string>([
    self,
    post.internalLinkTop?.url,
    post.internalLinkBottom?.url,
  ].filter(Boolean) as string[]);
  let count = 0;

  return post.sections.map((sec) => ({
    heading: sec.heading,
    paragraphs: sec.paragraphs.map((para): Segment[] => {
      if (count >= MAX_CONTEXT_LINKS) return [{ text: para }];
      for (const rule of CONTEXT_RULES) {
        if (used.has(rule.url) || !isLinkable(rule.url)) continue;
        // 문단에서 가장 먼저 나오는 표현에 링크
        let best = -1;
        let phrase = '';
        for (const ph of rule.phrases) {
          const i = para.indexOf(ph);
          if (i !== -1 && (best === -1 || i < best)) {
            best = i;
            phrase = ph;
          }
        }
        if (best === -1) continue;
        used.add(rule.url);
        count += 1;
        const out: Segment[] = [];
        if (best > 0) out.push({ text: para.slice(0, best) });
        out.push({ text: phrase, href: rule.url });
        const rest = para.slice(best + phrase.length);
        if (rest) out.push({ text: rest });
        return out;
      }
      return [{ text: para }];
    }),
  }));
}
