import React from 'react';

const ProductGrid = ({ children, title, viewAllLink }) => {
  return (
    <div className="py-8">
      {(title || viewAllLink) && (
        <div className="flex justify-between items-end mb-6 gap-4">
          {title && <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-gray-900">{title}</h2>}
          {viewAllLink && (
            <a href={viewAllLink} className="shrink-0 text-blue-600 hover:text-blue-800 font-semibold text-sm transition-colors">
              View All &rarr;
            </a>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-6">
        {children}
      </div>
    </div>
  );
};

export default ProductGrid;
