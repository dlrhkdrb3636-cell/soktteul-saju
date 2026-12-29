// 판매 상품 목록. 가격은 사주 사업 시트·사이트 표시 가격과 같게 맞춘다 (정가는 할인 표시용, 할인가의 2배 = 50% 할인).
export const PRODUCTS = {
  basic: { id: 'basic', name: '기본 사주', listPrice: 5800, price: 2900 },
  deep: { id: 'deep', name: '심화 사주', listPrice: 13800, price: 6900 },
  career: { id: 'career', name: '직장·재물운', listPrice: 9800, price: 4900 },
  lovesolo: { id: 'lovesolo', name: '1인 연애운', listPrice: 7800, price: 3900 },
  love: { id: 'love', name: '연애운+2인궁합', listPrice: 19800, price: 9900 },
  marriage: { id: 'marriage', name: '결혼운', listPrice: 9800, price: 4900 },
  newyear: { id: 'newyear', name: '2027 신년운세', listPrice: 29800, price: 14900 },
};

export const isProduct = (id) => Object.hasOwn(PRODUCTS, id);
