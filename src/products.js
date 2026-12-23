// 판매 상품 목록. 가격은 사주 사업 시트·사이트 표시 가격과 같게 맞춘다 (정가는 할인 표시용).
export const PRODUCTS = {
  basic: { id: 'basic', name: '기본 사주', listPrice: 9900, price: 4900 },
  deep: { id: 'deep', name: '심화 사주', listPrice: 19900, price: 9900 },
  career: { id: 'career', name: '직장·재물운', listPrice: 19900, price: 9900 },
  lovesolo: { id: 'lovesolo', name: '1인 연애운', listPrice: 9900, price: 5900 },
  love: { id: 'love', name: '연애운+2인궁합', listPrice: 29900, price: 19900 },
  marriage: { id: 'marriage', name: '결혼운', listPrice: 14900, price: 9900 },
  newyear: { id: 'newyear', name: '2027 신년운세', listPrice: 59900, price: 29900 },
};

export const isProduct = (id) => Object.hasOwn(PRODUCTS, id);
