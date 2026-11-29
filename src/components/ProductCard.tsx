import React from "react";
import { Product } from "../types.js";
import { ShoppingCart, Check, AlertCircle } from "lucide-react";

interface ProductCardProps {
  product: Product;
  onAddToCart: (p: Product) => void;
  isInCart: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  isInCart,
}) => {
  const imageUrl = product.image_url || (product.images && product.images[0]) || "https://placehold.co/400x300?text=No+Image";

  return (
    <div id={`product-card-${product.id}`} className="flex-none w-64 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden flex flex-col hover:border-white/20 hover:scale-[1.02] transition-all duration-300 shadow-xl shadow-black/20">
      <div className="relative aspect-video w-full bg-white/[0.02] overflow-hidden group">
        <img
          src={imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 right-3">
          <span className={`px-2.5 py-1 text-xs font-semibold rounded-full backdrop-blur-sm ${
            product.in_stock 
              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
              : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
          }`}>
            {product.in_stock ? "In Stock" : "Out of Stock"}
          </span>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h4 className="font-semibold text-slate-100 text-sm line-clamp-2 min-h-[40px] tracking-tight" title={product.name}>
            {product.name}
          </h4>
          {product.summary && (
            <p className="text-xs text-slate-400 mt-1 line-clamp-2">
              {product.summary}
            </p>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] text-indigo-300 font-bold font-mono uppercase tracking-wider">
              {product.price.currency}
            </span>
            <span className="text-lg font-extrabold text-white tracking-tight">
              {product.price.amount.toLocaleString()}
            </span>
          </div>

          <button
            id={`btn-add-to-cart-${product.id}`}
            onClick={() => product.in_stock && onAddToCart(product)}
            disabled={!product.in_stock}
            className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center ${
              !product.in_stock
                ? "bg-white/5 text-slate-500 cursor-not-allowed border border-white/5"
                : isInCart
                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30 shadow-lg shadow-emerald-500/10"
                : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 border border-indigo-500/20"
            }`}
            title={isInCart ? "Added to Cart" : "Add to Cart"}
          >
            {isInCart ? (
              <Check className="h-4.5 w-4.5 stroke-[2.5]" />
            ) : (
              <ShoppingCart className="h-4.5 w-4.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
