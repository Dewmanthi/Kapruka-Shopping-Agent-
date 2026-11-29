import React, { useState, useEffect, useRef } from "react";
import { Message, CartItem, Product, Category, PastOrder } from "./types.js";
import { ProductCarousel } from "./components/ProductCarousel.js";
import { CheckoutForm } from "./components/CheckoutForm.js";
import { 
  Send, Sparkles, ShoppingBag, Trash2, Languages, Loader2, ArrowRight, MapPin, Truck, Check, HelpCircle, Phone, CreditCard, ChevronRight, CheckCircle2, Search, History, RotateCcw, Eye
} from "lucide-react";
import ReactMarkdown from "react-markdown";

const PRESET_QUICK_ACTIONS = [
  { label: "🔍 Search Birthday Cakes", text: "Search for premium birthday cakes on Kapruka" },
  { label: "🌹 Gifting Roses & Flowers", text: "Find elegant red roses and flower bouquets" },
  { label: "🍫 Chocolates for Mom", text: "Show me premium chocolate gift packs available" },
  { label: "📦 Track My Order", text: "How can I track the status of my Kapruka order?" }
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      sender: "agent",
      text: "Welcome to your Kapruka AI Shopping Assistant! 🌸\n\nI can help you search for cakes, fresh flower bouquets, chocolates, and custom gifts. I can also check flat-fee shipping rates to any city in Sri Lanka, generate instant checkout/payment links, and track your active Kapruka shipments in real-time.\n\nType a search term or click one of the quick actions below to get started!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const [inputMessage, setInputMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<any | null>(null);
  const [language, setLanguage] = useState<"singlish" | "sinhala" | "english">("singlish");
  
  // Tracking states
  const [trackingNo, setTrackingNo] = useState("");
  const [trackingDetails, setTrackingDetails] = useState<any | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  // Recent order states
  const [pastOrders, setPastOrders] = useState<PastOrder[]>([]);
  const [recentOrdersLoading, setRecentOrdersLoading] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  const fetchRecentOrders = async () => {
    setRecentOrdersLoading(true);
    try {
      const res = await fetch("/api/recent-orders");
      const data = await res.json();
      if (data && data.orders) {
        setPastOrders(data.orders);
      }
    } catch (err) {
      console.error("Failed to fetch past orders:", err);
    } finally {
      setRecentOrdersLoading(false);
    }
  };

  useEffect(() => {
    fetchRecentOrders();
  }, []);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto scroll to latest chats
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend?: string) => {
    const finalMsg = textToSend || inputMessage;
    if (!finalMsg.trim()) return;

    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: finalMsg,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputMessage("");
    setLoading(true);

    try {
      // Append the full messages array history to backend endpoint for memory
      const chatHistoryAndProps = [...messages, userMsg];

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: chatHistoryAndProps })
      });

      const data = await response.json();

      if (data && !data.error) {
        const agentMsg: Message = {
          id: `msg-${Date.now()}`,
          sender: "agent",
          text: data.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          products: data.products,
          categories: data.categories,
          orderDetails: data.orderDetails,
          trackingDetails: data.trackingDetails,
          deliveryInfo: data.deliveryInfo
        };

        setMessages((prev) => [...prev, agentMsg]);

        // If direct checkout details returned, inject them
        if (data.orderDetails) {
          setCheckoutResult(data.orderDetails);
        }
      } else {
        throw new Error(data.error || "Failed conversation transaction");
      }
    } catch (error) {
      console.error("Chat error:", error);
      const errorMsg: Message = {
        id: `msg-err-${Date.now()}`,
        sender: "agent",
        text: "I apologize for the inconvenience. I encountered a temporary technical issue while retrieving the requested shopping data. Please try sending your message again, or refresh the page if the issue persists.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const exists = prev.find((item) => item.product.id === product.id);
      if (exists) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1, icing_text: null }];
    });
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleAdjustQuantity = (productId: string, val: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          const newQty = item.quantity + val;
          return { ...item, quantity: newQty < 1 ? 1 : newQty };
        }
        return item;
      })
    );
  };

  const handleIcingTextChange = (productId: string, txt: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, icing_text: txt || null } : item
      )
    );
  };

  // Conversational API track order hook
  const handleTrackOrderClick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingNo.trim()) return;

    setTrackingLoading(true);
    setTrackingError(null);
    setTrackingDetails(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            { sender: "user", text: `Can you track my order status for: ${trackingNo}` }
          ]
        })
      });
      const data = await response.json();
      if (data && data.trackingDetails) {
        setTrackingDetails(data.trackingDetails);
      } else {
        setTrackingError("Invalid order key or order not paid yet. Make sure it format matches Kapruka (e.g. VIMP34456CB2).");
      }
    } catch (_) {
      setTrackingError("Could not connect to tracking provider.");
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleCheckTrackStatus = async (orderRef: string) => {
    setTrackingNo(orderRef);
    setTrackingLoading(true);
    setTrackingError(null);
    setTrackingDetails(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            { sender: "user", text: `Can you track my order status for: ${orderRef}` }
          ]
        })
      });
      const data = await response.json();
      if (data && data.trackingDetails) {
        setTrackingDetails(data.trackingDetails);
      } else {
        setTrackingError("Invalid order key or order not paid yet.");
      }
    } catch (_) {
      setTrackingError("Could not connect to tracking provider.");
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleReorder = (items: any[]) => {
    setCart((prev) => {
      let updated = [...prev];
      items.forEach((item) => {
        const existsIdx = updated.findIndex((i) => i.product.id === item.product.id);
        if (existsIdx > -1) {
          updated[existsIdx] = {
            ...updated[existsIdx],
            quantity: updated[existsIdx].quantity + item.quantity
          };
        } else {
          updated.push({
            product: item.product,
            quantity: item.quantity,
            icing_text: item.icing_text || null
          });
        }
      });
      return updated;
    });
  };

  const cartTotal = cart.reduce((acc, item) => acc + (item.product.price.amount * item.quantity), 0);

  return (
    <main id="app-workspace" className="h-screen w-screen bg-slate-950 overflow-hidden flex flex-col font-sans antialiased text-slate-200 relative">
      
      {/* Mesh Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-600/15 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-emerald-600/15 rounded-full blur-[120px]"></div>
        <div className="absolute top-[30%] left-[40%] w-[300px] h-[300px] bg-purple-600/10 rounded-full blur-[100px]"></div>
      </div>
      
      {/* HEADER BAR */}
      <header id="top-nav" className="bg-white/5 backdrop-blur-md border-b border-white/10 px-6 pt-7 pb-4 flex items-center justify-between shrink-0 z-10 relative">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-indigo-500 to-indigo-700 rounded-xl p-2 shadow-lg shadow-indigo-500/20 flex items-center justify-center">
            <span className="font-extrabold text-white tracking-tighter text-sm">KP</span>
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100 flex items-center gap-1.5 leading-none">
              Kapruka AI Shopping Agent
              <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wide">
                MCP LIVE
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 font-mono mt-1">Kapruka Guest Gifting Engine</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Gifting cart sidebar toggle button */}
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-sans font-medium transition-all flex items-center gap-2 cursor-pointer border ${
              showSidebar 
                ? "bg-indigo-600/25 text-indigo-300 border-indigo-500/40 shadow-lg shadow-indigo-600/10" 
                : "bg-white/5 hover:bg-white/10 text-slate-300 border-white/10"
            }`}
            title={showSidebar ? "Mage Gift Basket eka wahanna" : "Mage Gift Basket eka arinna"}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Gifting Cart</span>
            {cart.length > 0 && (
              <span className="bg-indigo-600 text-white font-mono font-extrabold text-[9px] px-1.5 py-0.5 rounded-full select-none animate-pulse">
                {cart.length}
              </span>
            )}
          </button>

          {/* Quick dialect pill */}
          <div className="bg-white/5 border border-white/10 px-3 py-1 rounded-xl flex items-center gap-1 text-slate-300 text-xs font-mono font-medium">
            <Languages className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden sm:inline">සිංහල | Singlish | EN</span>
          </div>
        </div>
      </header>

      {/* CORE FRAMEWORK AREA */}
      <div className="flex-1 flex overflow-hidden relative z-10">
        
        {/* LEFT WORKSPACE: IMMERSIVE CONVERSATIONAL INTERFACE */}
        <div id="chat-surface" className="flex-1 flex flex-col bg-white/[0.02] backdrop-blur-md border-r border-white/10 overflow-hidden">
          
          {/* Scrollable messages zone */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {messages.map((m) => (
              <div 
                key={m.id} 
                className={`flex flex-col max-w-[85%] ${
                  m.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                  m.sender === "user" 
                    ? "bg-indigo-600 text-white font-medium rounded-tr-sm shadow-lg shadow-indigo-600/25 border border-indigo-500/20" 
                    : "bg-white/10 backdrop-blur-md text-slate-100 border border-white/15 rounded-tl-sm shadow-xl shadow-black/10"
                }`}>
                  <div className="markdown-body prose prose-invert max-w-none text-sm leading-relaxed text-slate-200">
                    <ReactMarkdown>
                      {m.text}
                    </ReactMarkdown>
                  </div>

                  {/* Render inline order confirmed summary if output returned */}
                  {m.orderDetails && (
                    <div className="mt-4 p-4 bg-white/5 border border-white/10 rounded-xl space-y-3 font-sans">
                      <div className="flex items-center gap-2 text-emerald-400">
                        <CheckCircle2 className="h-5 w-5 fill-emerald-500/10" />
                        <div>
                          <h5 className="font-bold text-xs uppercase font-mono tracking-wider text-white">Checkout Session Created</h5>
                          <span className="text-[10px] text-slate-400 font-mono">ID: {m.orderDetails.order_ref}</span>
                        </div>
                      </div>

                      <div className="text-xs text-slate-300 font-mono py-1 border-y border-white/10 space-y-1">
                        <div className="flex justify-between">
                          <span>Items Subtotal:</span>
                          <span>LKR {m.orderDetails.summary.items_total.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Delivery Fee:</span>
                          <span>LKR {m.orderDetails.summary.delivery_fee.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between font-bold text-white">
                          <span>Grand Total:</span>
                          <span>LKR {m.orderDetails.summary.grand_total.toLocaleString()}</span>
                        </div>
                      </div>

                      <a 
                        href={m.orderDetails.checkout_url}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors shadow-lg shadow-emerald-500/20"
                      >
                        <CreditCard className="h-4 w-4" />
                        Click to Complete Payment
                      </a>
                      <p className="text-[9px] text-slate-400 text-center font-mono leading-none">Checkout lifetime locks price for 60 minutes.</p>
                    </div>
                  )}
                </div>

                {/* Inline Product suggestions if returned */}
                {m.products && m.products.length > 0 && (
                  <ProductCarousel
                    products={m.products}
                    cart={cart}
                    onAddToCart={handleAddToCart}
                  />
                )}

                <span className="text-[10px] text-slate-500 mt-1.5 font-mono px-1">
                  {m.timestamp}
                </span>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3 mr-auto max-w-[80%]">
                <div className="bg-white/10 backdrop-blur-md border border-white/10 p-4 rounded-2xl rounded-tl-sm flex items-center gap-2.5 shadow-lg text-sm text-slate-300">
                  <Loader2 className="h-4 w-4 text-indigo-400 animate-spin" />
                  <span className="font-mono text-xs text-indigo-300">Kapruka Shopping Agent is querying databases...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick preset trigger suggestions */}
          <div className="px-6 py-2.5 border-t border-white/10 bg-white/[0.02] backdrop-blur-md shrink-0 flex gap-2 overflow-x-auto scrollbar-none">
            {PRESET_QUICK_ACTIONS.map((act) => (
              <button
                key={act.label}
                onClick={() => handleSendMessage(act.text)}
                className="flex-none px-3 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-sans font-medium rounded-full transition-all flex items-center gap-1"
              >
                {act.label}
              </button>
            ))}
          </div>

          {/* TEXT INPUT CONTROLS */}
          <div id="chat-composer" className="p-4 bg-white/5 backdrop-blur-md border-t border-white/10 shrink-0 flex items-center gap-3">
            <input
              type="text"
              required
              id="chat-input"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Kapruka Shopping Agent ekka chat karanna (e.g. roses search karanna click rate colombo 03...)"
              className="flex-1 bg-white/5 border border-white/10 text-slate-100 placeholder:text-slate-400 text-sm px-4 py-2.5 rounded-xl font-sans focus:outline-none focus:border-indigo-400/50 backdrop-blur-sm transition-all focus:bg-white/10"
            />
            
            <button
              onClick={() => handleSendMessage()}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold p-2.5 rounded-xl flex items-center justify-center transition-all hover:scale-102 active:scale-98 cursor-pointer shadow-lg shadow-indigo-600/30"
              title="Send message"
            >
              <Send className="h-4.5 w-4.5 stroke-[2.5]" />
            </button>
          </div>

        </div>

        {/* RIGHT DRAWER: COLLAPSIBLE SIDEBAR FOR PERSISTENCE & UTILITIES */}
        <div 
          id="quick-utilities-sidebar" 
          className={`bg-white/5 backdrop-blur-xl border-white/10 flex flex-col overflow-hidden select-none transition-all duration-300 ${
            showSidebar ? "w-[380px] border-l" : "w-0 opacity-0 border-l-0 pointer-events-none"
          }`}
        >
          
          {/* PERSISTENT SHOPPING CART SECTION */}
          <div className="p-4 border-b border-white/10 max-h-[35%] flex flex-col overflow-hidden shrink-0">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4.5 w-4.5 text-indigo-400" />
                <h2 className="text-sm font-bold text-slate-200">Gifting Cart</h2>
              </div>
              <span className="font-mono text-[10px] text-indigo-300 bg-white/5 border border-white/10 px-2 py-0.5 rounded font-bold">
                {cart.length} Items
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="bg-white/5 text-slate-500 border border-white/10 rounded-full h-12 w-12 flex items-center justify-center">
                  <ShoppingBag className="h-6 w-6 text-slate-400" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-300 font-sans">Your gift basket is empty</h4>
                  <p className="text-[10px] text-slate-500 mt-1 max-w-[200px] leading-relaxed font-sans">
                    Kapruka Shopping Agent is ready to find beautiful birthday cakes, cookies, or roses. Just ask to search!
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                {cart.map((item) => (
                  <div key={item.product.id} className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-2">
                    <div className="flex gap-2.5">
                      <div className="h-12 w-12 rounded-lg bg-black/25 overflow-hidden shrink-0">
                        <img 
                          src={item.product.image_url || "https://placehold.co/100"} 
                          alt={item.product.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-semibold text-slate-200 line-clamp-1">{item.product.name}</h4>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[11px] text-indigo-300 font-mono font-bold">
                            LKR {item.product.price.amount.toLocaleString()}
                          </span>
                          
                          {/* Qty Counter */}
                          <div className="flex items-center border border-white/10 bg-black/20 rounded-lg">
                            <button 
                              onClick={() => handleAdjustQuantity(item.product.id, -1)}
                              className="px-2 py-0.5 text-xs text-slate-400 hover:text-white font-bold"
                            >
                              -
                            </button>
                            <span className="px-2 text-[10px] font-mono text-slate-200 font-bold">{item.quantity}</span>
                            <button 
                              onClick={() => handleAdjustQuantity(item.product.id, 1)}
                              className="px-2 py-0.5 text-xs text-slate-400 hover:text-white font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Cake icing customizer */}
                    {item.product.id.toLowerCase().includes("cake") && (
                      <div className="bg-black/20 p-2 rounded-lg border border-white/10">
                        <label className="block text-[9px] font-mono text-slate-400 uppercase tracking-wide mb-1 font-bold">Icing Text (Optional)</label>
                        <input
                          type="text"
                          maxLength={60}
                          placeholder="e.g. Happy Birthday Amma!"
                          value={item.icing_text || ""}
                          onChange={(e) => handleIcingTextChange(item.product.id, e.target.value)}
                          className="w-full bg-white/5 text-[10px] text-slate-200 border border-white/10 rounded px-2 py-1 focus:outline-none focus:bg-white/13"
                        />
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button 
                        onClick={() => handleRemoveFromCart(item.product.id)}
                        className="text-[10px] text-rose-500 hover:text-rose-400 flex items-center gap-1 font-mono font-bold uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Cart summary and click-to-pay triggers */}
            {cart.length > 0 && (
              <div className="pt-3 border-t border-white/10 shrink-0 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 font-bold font-mono">Basket Total:</span>
                  <span className="text-sm font-extrabold text-white">
                    LKR {cartTotal.toLocaleString()}
                  </span>
                </div>

                {!showCheckout ? (
                  <button
                    onClick={() => setShowCheckout(true)}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all hover:scale-101 cursor-pointer shadow-lg shadow-indigo-600/35 border border-indigo-500/20"
                  >
                    Proceed to Guest Gifting
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            )}
          </div>

          {/* RECENT ORDERS HISTORY SECTION */}
          <div className="p-4 flex-1 flex flex-col overflow-hidden border-b border-white/10">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <History className="h-4.5 w-4.5 text-indigo-400" />
                <h2 className="text-sm font-bold text-slate-200 font-sans">Recent Orders</h2>
              </div>
              <span className="font-mono text-[10px] text-indigo-300 bg-white/5 border border-white/10 px-2 py-0.5 rounded font-bold">
                {pastOrders.length} Completed
              </span>
            </div>

            {recentOrdersLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="h-5 w-5 text-indigo-400 animate-spin" />
              </div>
            ) : pastOrders.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2">
                <History className="h-8 w-8 text-slate-600" />
                <p className="text-[10px] text-slate-500 max-w-[180px] font-sans">
                  No purchase history found. Placings completed checkouts registers them here.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                {pastOrders.map((order) => (
                  <div key={order.order_ref} className="p-3 bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 hover:border-white/15 rounded-xl space-y-2 transition-all">
                    
                    {/* Header */}
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono text-[9px] font-extrabold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded uppercase tracking-wider">
                          {order.order_ref}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-1 font-mono">
                          {order.date} • {order.delivery_city}
                        </div>
                      </div>
                      
                      <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                        order.status === "Delivered" 
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-400/20" 
                          : order.status === "In Transit"
                          ? "bg-amber-500/10 text-amber-400 border border-amber-400/20"
                          : "bg-indigo-500/10 text-indigo-400 border border-indigo-400/20"
                      }`}>
                        {order.status}
                      </span>
                    </div>

                    {/* Products summary list */}
                    <div className="space-y-1.5 pt-1.5 border-t border-white/5 text-xs text-slate-300">
                      {order.items.map((item, itIdx) => (
                        <div key={itIdx} className="flex justify-between items-start gap-2">
                          <span className="line-clamp-1 flex-1 font-sans text-slate-300">
                            {item.product.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0 select-none">
                            Qty: {item.quantity}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                      <span className="text-[10px] font-bold font-mono text-slate-300">
                        Total: LKR {order.summary.grand_total.toLocaleString()}
                      </span>
                      
                      {/* Action buttons */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            // Check track status
                            handleCheckTrackStatus(order.order_ref);
                          }}
                          className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-300 hover:text-white rounded-lg text-[9px] font-mono font-bold flex items-center gap-1 transition-all cursor-pointer"
                          title="Track real-time status"
                        >
                          <Eye className="h-3 w-3" />
                          Track
                        </button>
                        
                        <button
                          onClick={() => {
                            // Reorder items
                            handleReorder(order.items);
                          }}
                          className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[9px] font-mono font-bold flex items-center gap-1 transition-all shadow-md shadow-indigo-600/20 border border-indigo-500/20 cursor-pointer"
                          title="Add items to cart"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reorder
                        </button>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ACTIVE DISPATCH TRACKING AREA */}
          <div className="p-4 bg-white/5 border-t border-white/10 shrink-0 flex flex-col">
            <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-2.5 font-sans">
              <Truck className="h-4 w-4 text-indigo-400" />
              Real-time Order Status Tracker
            </h3>
            
            <form onSubmit={handleTrackOrderClick} className="flex gap-2 mb-3">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Order No (e.g. VIMP3445)"
                  value={trackingNo}
                  onChange={(e) => setTrackingNo(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/5 border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:bg-white/10"
                />
              </div>
              <button
                type="submit"
                disabled={trackingLoading}
                className="bg-white/10 border border-white/10 text-slate-300 text-xs px-3 rounded-lg font-mono font-semibold hover:text-white disabled:opacity-40"
              >
                {trackingLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Track"}
              </button>
            </form>

            {/* Tracking detail timeline */}
            {trackingError && (
              <p className="text-[10px] text-rose-500 bg-rose-500/10 p-2 rounded-lg border border-rose-500/20 leading-relaxed font-sans">{trackingError}</p>
            )}

            {trackingDetails && (
              <div className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-2 max-h-32 overflow-y-auto scrollbar-thin">
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className="text-[11px] font-bold text-slate-200 uppercase tracking-wide">{trackingDetails.order_number}</h5>
                    <span className="text-[9px] text-emerald-400 font-mono font-medium whitespace-nowrap bg-emerald-500/10 px-1.5 py-0.5 rounded uppercase mt-0.5 inline-block">
                      {trackingDetails.status}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold">{trackingDetails.amount}</span>
                </div>

                {trackingDetails.progress && trackingDetails.progress.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    {trackingDetails.progress.map((step: any, sIdx: number) => (
                      <div key={sIdx} className="flex gap-2 text-[10px] items-start">
                        <div className="h-1.5 w-1.5 rounded-full bg-indigo-400 mt-1 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-300 leading-none">{step.step}</p>
                          <span className="text-[8px] text-slate-500 font-mono">{step.timestamp}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

        </div>

      </div>

      {/* OVERLAY: GUEST CHECKOUT SLIDE FOR CONCENTRATION & DESIGN POLISH */}
      {showCheckout && (
        <div id="checkout-modal" className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md relative animate-in fade-in-50 zoom-in-95 duration-200">
            {checkoutResult ? (
              <div className="bg-slate-950/95 border border-white/10 rounded-3xl p-6 text-center space-y-5 text-sans backdrop-blur-xl">
                <div className="h-12 w-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                  <Check className="h-6 w-6 stroke-[3]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-100">Checkout Link Generated!</h3>
                  <p className="text-xs text-slate-400 mt-1.5 font-sans leading-relaxed">
                    Your secure checkout link has been successfully generated. You can click the button below to proceed to Kapruka's official safe checkout gateway to complete your payment as a guest.
                  </p>
                </div>

                <div className="p-4 bg-white/5 border border-white/10 text-left rounded-2xl font-mono text-xs text-slate-300 space-y-1.5 leading-relaxed">
                  <div className="flex justify-between">
                    <span>Reference No:</span>
                    <span className="text-slate-100 font-semibold">{checkoutResult.order_ref}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Grand Total:</span>
                    <span className="text-indigo-300 font-extrabold">LKR {checkoutResult.summary.grand_total.toLocaleString()}</span>
                  </div>
                </div>

                <a
                  href={checkoutResult.checkout_url}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors uppercase font-mono tracking-wider shadow-lg shadow-indigo-600/35 border border-indigo-500/25 animate-pulse"
                >
                  <CreditCard className="h-4.5 w-4.5" />
                  Continue on Kapruka Safe Gateway
                </a>

                <button
                  onClick={() => {
                    setCheckoutResult(null);
                    setShowCheckout(false);
                    setCart([]);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-300 underline font-mono cursor-pointer"
                >
                  Done with checkout
                </button>
              </div>
            ) : (
              <div className="bg-slate-950/95 rounded-3xl overflow-hidden border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto">
                <CheckoutForm
                  cart={cart}
                  currency="LKR"
                  onOrderPlaced={(confirmation) => {
                    setCheckoutResult(confirmation);
                    fetchRecentOrders();
                  }}
                  onCancel={() => setShowCheckout(false)}
                />
              </div>
            )}
          </div>
        </div>
      )}

    </main>
  );
}
