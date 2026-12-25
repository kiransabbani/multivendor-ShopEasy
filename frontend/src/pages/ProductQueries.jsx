import React, { useEffect, useRef, useState } from 'react';
import {
  Check, CheckCheck, HelpCircle, Clock3, MessageCircle, Plus, Search, Send, Store, XCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { useRealtime } from '../context/RealtimeContext';
import { useAuth } from '../context/AuthContext';
import { productQueriesAPI, vendorAPI } from '../services/api';

const formatDate = (date) => new Date(date).toLocaleString([], {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit'
});

const ProductQueries = ({ role }) => {
  const { user } = useAuth();
  const { socket } = useRealtime();
  const [queries, setQueries] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [endingChat, setEndingChat] = useState(false);
  const [showEndChatDialog, setShowEndChatDialog] = useState(false);
  const [showNewQuery, setShowNewQuery] = useState(false);
  const messagesEndRef = useRef(null);

  const selectedQuery = queries.find((query) => query._id === selectedId);

  const loadQueries = async (notify = false) => {
    try {
      const response = await productQueriesAPI.getAll();
      const data = response.data?.data || [];
      setQueries(data);
      setSelectedId((current) => (
        current && data.some((query) => query._id === current)
          ? current
          : data[0]?._id || null
      ));
    } catch (error) {
      if (notify) toast.error(error.response?.data?.message || 'Unable to refresh product queries');
      else toast.error(error.response?.data?.message || 'Unable to load product queries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueries();
    if (role === 'vendor') {
      vendorAPI.getProducts()
        .then((response) => setProducts(response.data?.data || []))
        .catch((error) => toast.error(error.response?.data?.message || 'Unable to load your products'));
    }
  }, [role]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleQueryUpdate = () => loadQueries(true);
    socket.on('product-query:updated', handleQueryUpdate);
    return () => socket.off('product-query:updated', handleQueryUpdate);
  }, [socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedId, selectedQuery?.messages?.length]);

  const filteredQueries = queries.filter((query) => {
    const vendorName = query.vendor?.storeName || '';
    const productName = query.product?.name || '';
    const latestMessage = query.messages?.[query.messages.length - 1]?.content || '';
    const searchText = `${query.subject} ${vendorName} ${productName} ${latestMessage}`.toLowerCase();
    return searchText.includes(search.toLowerCase());
  });

  const applyQueryUpdate = (updatedQuery) => {
    setQueries((current) => {
      const next = [updatedQuery, ...current.filter((query) => query._id !== updatedQuery._id)];
      return next.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    });
    setSelectedId(updatedQuery._id);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!selectedProduct || !message.trim()) return;
    setCreating(true);
    try {
      const response = await productQueriesAPI.create({ productId: selectedProduct, message });
      applyQueryUpdate(response.data.data);
      setMessage('');
      setShowNewQuery(false);
      toast.success('Product query sent to the admin team');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to create product query');
    } finally {
      setCreating(false);
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();
    if (!selectedQuery || !newMessage.trim()) return;
    setSending(true);
    try {
      const response = await productQueriesAPI.sendMessage(selectedQuery._id, newMessage);
      applyQueryUpdate(response.data.data);
      setNewMessage('');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async () => {
    if (!selectedQuery) return;
    const status = selectedQuery.status === 'open' ? 'resolved' : 'open';
    try {
      const response = await productQueriesAPI.updateStatus(selectedQuery._id, status);
      applyQueryUpdate(response.data.data);
      toast.success(status === 'resolved' ? 'Query marked as resolved' : 'Query reopened');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update query status');
    }
  };

  const handleEndChat = async () => {
    if (!selectedQuery || selectedQuery.status !== 'open') return;
    setEndingChat(true);
    try {
      const response = await productQueriesAPI.updateStatus(selectedQuery._id, 'resolved');
      applyQueryUpdate(response.data.data);
      setShowEndChatDialog(false);
      toast.success('Chat ended');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to end chat');
    } finally {
      setEndingChat(false);
    }
  };

  const vendorName = selectedQuery?.vendor?.storeName || 'Vendor';
  const recipientName = role === 'admin' ? vendorName : 'ShopEasy support';

  return (
    <section className="flex h-[calc(100vh-9rem)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
        <div>
          <div className="flex items-center gap-2 text-blue-700">
            <MessageCircle className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-[0.16em]">
              {role === 'admin' ? 'Vendor support' : 'Admin support'}
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">Product queries</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {role === 'admin'
              ? 'Keep product conversations with vendors in one place.'
              : 'Get help from the admin team about your products.'}
          </p>
        </div>
        {role === 'vendor' && (
          <button
            type="button"
            onClick={() => setShowNewQuery((current) => !current)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New query</span>
          </button>
        )}
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-b border-slate-100 md:border-b-0 md:border-r">
          <div className="border-b border-slate-100 p-3">
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search conversations"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:bg-white"
                aria-label="Search product queries"
              />
            </label>
          </div>

          {showNewQuery && role === 'vendor' && (
            <form onSubmit={handleCreate} className="space-y-3 border-b border-blue-100 bg-blue-50/70 p-4">
              <p className="text-sm font-semibold text-slate-800">Ask about a product</p>
              <select
                value={selectedProduct}
                onChange={(event) => setSelectedProduct(event.target.value)}
                className="input"
                required
              >
                <option value="">Choose a product</option>
                {products.map((product) => (
                  <option key={product._id} value={product._id}>{product.name}</option>
                ))}
              </select>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Describe your question..."
                rows={3}
                maxLength={5000}
                className="input resize-none"
                required
              />
              <button type="submit" disabled={creating || !products.length} className="btn-primary w-full">
                {creating ? 'Sending...' : 'Send to admin'}
              </button>
            </form>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <p className="p-5 text-sm text-slate-500">Loading conversations...</p>
            ) : filteredQueries.length ? filteredQueries.map((query) => {
              const lastMessage = query.messages?.[query.messages.length - 1];
              return (
                <button
                  type="button"
                  key={query._id}
                  onClick={() => setSelectedId(query._id)}
                  className={`w-full border-b border-slate-100 px-4 py-4 text-left transition hover:bg-slate-50 ${
                    selectedId === query._id ? 'bg-blue-50/80' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{query.subject}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      query.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {query.status}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {role === 'admin' ? `${query.vendor?.storeName || 'Vendor'} · ` : ''}
                    {query.product?.name || 'Product'}
                  </p>
                  <p className="mt-2 truncate text-xs text-slate-500">{lastMessage?.content || 'No messages yet'}</p>
                  <p className="mt-2 text-[10px] text-slate-400">
                    {lastMessage?.createdAt ? formatDate(lastMessage.createdAt) : formatDate(query.updatedAt)}
                  </p>
                </button>
              );
            }) : (
              <div className="p-6 text-center">
                <MessageCircle className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-600">
                  {queries.length ? 'No matching conversations' : 'No product queries yet'}
                </p>
                {!queries.length && role === 'vendor' && (
                  <p className="mt-1 text-xs text-slate-400">Start a conversation using “New query”.</p>
                )}
              </div>
            )}
          </div>
        </aside>

        <main className="flex min-h-0 flex-col bg-slate-50/60">
          {selectedQuery ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-slate-900">{selectedQuery.subject}</h2>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500">
                    <Store className="h-3.5 w-3.5" />
                    {selectedQuery.product?.name || 'Product'}
                    {role === 'admin' && ` · ${vendorName}`}
                  </p>
                </div>
                {role === 'admin' ? (
                  <button
                    type="button"
                    onClick={handleStatusChange}
                    className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      selectedQuery.status === 'open'
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                    }`}
                  >
                    {selectedQuery.status === 'open' ? <Check className="h-4 w-4" /> : <Clock3 className="h-4 w-4" />}
                    {selectedQuery.status === 'open' ? 'Resolve' : 'Reopen'}
                  </button>
                ) : selectedQuery.status === 'open' ? (
                  <button
                    type="button"
                    onClick={() => setShowEndChatDialog(true)}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    <XCircle className="h-4 w-4" />
                    End chat
                  </button>
                ) : null}
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
                <div className="mx-auto flex max-w-md items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11px] text-slate-500 shadow-sm">
                  <HelpCircle className="h-3.5 w-3.5 text-blue-500" />
                  Conversation with {recipientName} about {selectedQuery.product?.name || 'this product'}
                </div>
                {selectedQuery.messages?.map((item) => {
                  const isOwnMessage = item.sender?._id === user?._id || item.sender === user?._id;
                  return (
                    <div key={item._id} className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${
                        isOwnMessage
                          ? 'rounded-br-md bg-blue-600 text-white'
                          : 'rounded-bl-md border border-slate-100 bg-white text-slate-800'
                      }`}>
                        <div className={`mb-1 flex items-center justify-between gap-4 text-[10px] ${
                          isOwnMessage ? 'text-blue-100' : 'text-slate-400'
                        }`}>
                          <span className="font-semibold">
                            {isOwnMessage ? 'You' : item.sender?.name || (item.senderRole === 'admin' ? 'Admin' : vendorName)}
                          </span>
                          <span>{formatDate(item.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-wrap break-words text-sm leading-6">{item.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {selectedQuery.status === 'open' ? (
                <form onSubmit={handleSend} className="flex items-end gap-2 border-t border-slate-100 bg-white p-3 sm:gap-3 sm:p-4">
                  <textarea
                    value={newMessage}
                    onChange={(event) => setNewMessage(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={1}
                    maxLength={5000}
                    placeholder="Write a message... (Enter to send)"
                    className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    aria-label="Write a message"
                  />
                  <button
                    type="submit"
                    disabled={sending || !newMessage.trim()}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="border-t border-slate-100 bg-white px-4 py-4 text-center text-sm text-slate-500">
                  <CheckCheck className="mr-1 inline h-4 w-4 text-emerald-600" />
                  {role === 'vendor'
                    ? 'This chat has ended. Start a new query if you need more help.'
                    : 'This query is resolved. Reopen it to continue the conversation.'}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                icon={MessageCircle}
                title="Select a conversation"
                description="Choose a product query from the list to view its messages."
              />
            </div>
          )}
        </main>
      </div>
      {role === 'vendor' && (
        <ConfirmDialog
          isOpen={showEndChatDialog}
          onCancel={() => setShowEndChatDialog(false)}
          onConfirm={handleEndChat}
          title="End this chat?"
          message="The conversation will be marked as resolved and you will not be able to send more messages."
          confirmLabel="End chat"
          confirmColor="red"
          loading={endingChat}
        />
      )}
    </section>
  );
};

export default ProductQueries;
