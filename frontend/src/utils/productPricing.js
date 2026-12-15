export const getDiscountedPrice = (product) => {
  const discount = Number(product?.discount) || 0;
  return discount > 0
    ? Math.round(product.price * (1 - discount / 100) * 100) / 100
    : product.price;
};

export const hasProductDiscount = (product) => Number(product?.discount) > 0;
