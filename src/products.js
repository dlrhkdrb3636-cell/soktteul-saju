// 판매 상품 목록. 가격은 사주 사업 시트·사이트 표시 가격과 같게 맞춘다 (정가는 할인 표시용).
export const PRODUCTS = {
  basic: { id: 'basic', name: '기본 사주', listPrice: 4400, price: 2900 },
  deep: { id: 'deep', name: '심화 사주', listPrice: 10400, price: 6900 },
  career: { id: 'career', name: '직장·재물운', listPrice: 7400, price: 4900 },
  lovesolo: { id: 'lovesolo', name: '1인 연애운', listPrice: 5900, price: 3900 },
  love: { id: 'love', name: '연애운+2인궁합', listPrice: 14900, price: 9900 },
  marriage: { id: 'marriage', name: '결혼운', listPrice: 7400, price: 4900 },
  newyear: { id: 'newyear', name: '2027 신년운세', listPrice: 22400, price: 14900 },
};

export const isProduct = (id) => Object.hasOwn(PRODUCTS, id);
