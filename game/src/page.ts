/* 주소가 두 개다: 아이들 주소와, 그 뒤에 teacher/가 붙은 선생님 주소. 저장하는 곳도 따로라 한 기기에서 둘 다 열어도 섞이지 않는다 */
const path = location.pathname.replace(/index\.html$/, '');
/** 지금 열린 곳이 선생님 주소인지. 아이들 주소에는 선생님 화면도 버튼도 없다 */
export const TEACHER = /\/teacher\/$/.test(path);
/** 아이들 주소. QR과 초대에는 늘 이것을 쓴다 */
export const KIDS = location.origin + (TEACHER ? path.slice(0, -8) : path);
export const TEACHERS = KIDS + 'teacher/';
/** 첫 화면에서 관리자를 골랐는지 */
export const wantsBoss = () => TEACHER && /^#admin/i.test(location.hash);
/** 예전에 나눠 준 #teacher, 선생님 열쇠, 대표, 초대 링크를 아이들 주소에서 열었으면 선생님 주소로 보낸다 */
export function moved(): boolean {
  const h = location.hash; if (TEACHER || !location.protocol.startsWith('http') || !/^#(teacher(\/?$|=)|boss=|invite=)/i.test(h)) return false; location.replace(TEACHERS + (/^#teacher\/?$/i.test(h) ? '' : h)); return true;
}
