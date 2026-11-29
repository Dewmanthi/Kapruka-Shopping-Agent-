export interface Product {
  id: string;
  name: string;
  summary?: string;
  description?: string;
  price: {
    amount: number;
    currency: string;
  };
  compare_at_price: {
    amount: number;
    currency: string;
  } | null;
  in_stock: boolean;
  stock_level?: string;
  image_url: string | null;
  images?: string[];
  category?: {
    id: string;
    name: string;
    slug?: string;
  };
  url: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  icing_text: string | null;
}

export interface Recipient {
  name: string;
  phone: string;
}

export interface Sender {
  name: string;
  anonymous: boolean;
}

export interface Delivery {
  address: string;
  city: string;
  location_type: 'house' | 'apartment' | 'office' | 'other';
  date: string;
  instructions: string | null;
}

export interface OrderConfirmation {
  checkout_url: string;
  order_ref: string;
  summary: {
    items_total: number;
    delivery_fee: number;
    addons_total: number;
    grand_total: number;
    currency: string;
  };
  expires_at: string;
}

export interface Category {
  name: string;
  url: string;
  children?: Category[];
}

export interface Message {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  products?: Product[];
  categories?: Category[];
  orderDetails?: OrderConfirmation | null;
  trackingDetails?: any;
  deliveryInfo?: any;
  toolCalls?: {
    name: string;
    arguments: any;
    result?: string;
  }[];
}

export interface DeliveryCity {
  name: string;
  aliases: string[];
}

export interface PastOrder {
  order_ref: string;
  sender_name: string;
  recipient_name: string;
  date: string;
  status: 'Delivered' | 'In Transit' | 'Processing' | 'Pending Payment';
  items: {
    product: Product;
    quantity: number;
    icing_text: string | null;
  }[];
  delivery_city: string;
  summary: {
    items_total: number;
    delivery_fee: number;
    grand_total: number;
    currency: string;
  };
}
