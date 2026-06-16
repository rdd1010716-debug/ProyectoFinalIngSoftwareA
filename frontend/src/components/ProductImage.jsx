import { useState } from 'react';

const ProductImage = ({ src, alt, category, compact = false }) => {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;

  return (
    <div className={compact ? 'product-image-frame compact' : 'product-image-frame'}>
      {showImage ? (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span>{category || 'Producto'}</span>
      )}
    </div>
  );
};

export default ProductImage;
