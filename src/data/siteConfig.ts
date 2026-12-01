// 사이트 전역 설정 — 도메인·브랜드·연락처는 여기 한 곳에서만 바꾸면 됩니다.
import { INITIAL_BLOG_POSTS } from './blogPosts';

export const SITE_URL = 'https://www.websiteguide.io';
export const SITE_NAME = '웹사이트가이드';
export const SITE_NAME_FULL = '웹사이트가이드 (WebsiteGuide)';
export const EDITOR_NAME = '웹사이트가이드 편집팀';
export const CONTACT_EMAIL = 'jusonara@gmail.com';
export const TELEGRAM_HANDLE = '@done_011';
export const TELEGRAM_URL = 'https://t.me/done_011';

/**
 * 사이트 목록(sitesData.ts)·홈·카테고리 페이지 내용을 직접 고친 날.
 * 디렉터리 데이터를 수정했을 때만 바꾸세요.
 */
export const DIRECTORY_DATA_UPDATED = '2026-11-20';

/** 가장 최근에 발행·수정한 블로그 글 날짜 (blogPosts.ts에서 자동 계산) */
const LATEST_BLOG_DATE = INITIAL_BLOG_POSTS.reduce(
  (latest, post) => {
    const d = post.updatedDate || post.date;
    return d > latest ? d : latest;
  },
  '0000-00-00'
);

/**
 * 화면의 "최종 업데이트"와 홈·카테고리 페이지의 사이트맵 lastmod.
 * 디렉터리 수정일과 최신 블로그 글 날짜 중 더 최근 날짜를 자동으로 씁니다.
 * → 새 블로그 글을 발행하면(홈 최신 칼럼·푸터 목록이 실제로 바뀌므로) 날짜도 함께 갱신됩니다.
 */
export const DIRECTORY_UPDATED =
  LATEST_BLOG_DATE > DIRECTORY_DATA_UPDATED ? LATEST_BLOG_DATE : DIRECTORY_DATA_UPDATED;
