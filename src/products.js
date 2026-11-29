// 판매 상품 목록. 가격은 시트의 확정 전 가정값이므로 확정되면 여기만 고친다.
export const PRODUCTS = {
  basic: { id: 'basic', name: '기본 사주' },
  deep: { id: 'deep', name: '심화 사주' },
  love: { id: 'love', name: '연애운+2인궁합' },
  newyear: { id: 'newyear', name: '신년운세 (2027 정미년)' },
};

export const isProduct = (id) => Object.hasOwn(PRODUCTS, id);
