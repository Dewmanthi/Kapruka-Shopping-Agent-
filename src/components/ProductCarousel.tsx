import React from "react";
import { Product, CartItem } from "../types.js";
import { ProductCard } from "./ProductCard.js";

interface ProductCarouselProps {
  products: Product[];
  cart: CartItem[];
  onAddToCart: (p: Product) => void;
}

export const ProductCarousel: React.FC<ProductCarouselProps> = ({
  products,
  cart,
  onAddToCart,
}) => {
  if (!products || products.length === 0) return null;

  return (
    <div className="w-full my-4">
      <div className="flex items-center gap-2 mb-2 font-mono text-xs text-slate-400 font-medium uppercase tracking-wider">
        <span>Suggested Products</span>
        <span className="h-1 flex-1 bg-slate-100 rounded-full" />
        <span>{products.length} found</span>
      </div>
      
      <div className="flex overflow-x-auto pb-4 pt-1 gap-4 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
        {products.map((product) => {
          const isInCart = cart.some((item) => item.product.id === product.id);
          return (
            <ProductCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
              isInCart={isInCart}
            />
          );
        })}
      </div>
    </div>
  );
};
