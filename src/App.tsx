import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Minus, 
  Search, 
  Trash2, 
  PlusCircle,
  X,
  Settings,
  User,
  AlertTriangle,
  RefreshCw,
  ChefHat,
  RotateCcw,
  ArrowDownRight,
  Save,
  Calendar,
  FileText,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  LogOut,
  MessageSquare,
  CheckCircle2,
  ShoppingCart
} from 'lucide-react';

// Firebase Imports
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInAnonymously
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  serverTimestamp,
  writeBatch,
  orderBy
} from 'firebase/firestore';

// --- Configuração do Firebase (SUAS CHAVES REAIS) ---
const firebaseConfig = {
  apiKey: "AIzaSyADVXCBS_Q81h5XjrZyoQ9qsqEDjcVFjlY",
  authDomain: "estoque-pedra.firebaseapp.com",
  projectId: "estoque-pedra",
  storageBucket: "estoque-pedra.firebasestorage.app",
  messagingSenderId: "744016783764",
  appId: "1:744016783764:web:e39c24d68537885f904781"
};

// Inicialização Direta
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = "estoque-pedra-de-sal";

// --- Constantes de Estilo da Marca ---
const BRAND_COLOR = "bg-[#965A3E]"; 
const BRAND_COLOR_HOVER = "hover:bg-[#7a4932]";
const BRAND_TEXT = "text-[#965A3E]";
const BRAND_BORDER = "border-[#965A3E]";

// --- Tipos ---
interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  minStock: number;
  sold: number;
  lastUpdatedBy?: string;
  lastShift?: string;
  updatedAt?: any;
}

interface CategoryItem {
  id: string;
  name: string;
}

interface InventoryReport {
  id: string;
  date: string;
  shift: string;
  closedBy: string;
  closedAt: any;
  observations: string; 
  totalItems: number;
  totalSold: number;
  itemsSnapshot: InventoryItem[];
}

// --- Componente Modal Genérico ---
const Modal = ({ isOpen, onClose, title, children, persistent = false }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className={`${BRAND_COLOR} text-white p-4 flex justify-between items-center shrink-0`}>
          <h3 className="font-bold text-lg">{title}</h3>
          {!persistent && (
            <button onClick={onClose} className="p-1 hover:bg-white/20 rounded"><X size={24} /></button>
          )}
        </div>
        <div className="p-6 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
};

// --- App Principal ---
export default function InventoryAppPedraSalFinal() {
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [reports, setReports] = useState<InventoryReport[]>([]);
  const [loading, setLoading] = useState(true);

  // --- Sessão ---
  const [userName, setUserName] = useState<string>('');
  const [userShift, setUserShift] = useState<string>('');
  const [tempName, setTempName] = useState('');
  const [tempShift, setTempShift] = useState('Noite');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(true);

  // --- Estados de UI ---
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isDailySummaryOpen, setIsDailySummaryOpen] = useState(false);
  const [isShoppingListModalOpen, setIsShoppingListModalOpen] = useState(false);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  // --- Edição Manual ---
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  // --- Confirmação ---
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  // --- Formulários ---
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('');
  const [newItemMinStock, setNewItemMinStock] = useState('5');
  const [newCatName, setNewCatName] = useState('');

  // --- Formulário Fechamento ---
  const [reportDate, setReportDate] = useState('');
  const [reportShift, setReportShift] = useState('');
  const [reportObs, setReportObs] = useState('');

  // --- Inicialização ---
  useEffect(() => {
    const initAuth = async () => {
       await signInAnonymously(auth);
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setFirebaseUser);

    const savedName = localStorage.getItem('inv_app_name');
    const savedShift = localStorage.getItem('inv_app_shift');

    if (savedName && savedShift) {
      setUserName(savedName);
      setUserShift(savedShift);
      setIsLoginModalOpen(false);
    }

    const today = new Date().toISOString().split('T')[0];
    setReportDate(today);

    return () => unsubscribe();
  }, []);

  // --- Dados Firebase ---
  useEffect(() => {
    if (!firebaseUser) return;

    // Itens
    const unsubItems = onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'inventory')), (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as InventoryItem));
      setItems(data.sort((a, b) => a.name.localeCompare(b.name)));
      setLoading(false);
    });

    // Categorias
    const unsubCats = onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'categories')), (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as CategoryItem));
      if (data.length === 0) seedDefaultCategories();
      else {
        setCategories(data.sort((a, b) => a.name.localeCompare(b.name)));
        if (!newItemCategory && data.length > 0) setNewItemCategory(data[0].name);
      }
    });

    // Histórico
    const unsubReports = onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'reports'), orderBy('closedAt', 'desc')), (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as InventoryReport));
      setReports(data);
    });

    return () => { unsubItems(); unsubCats(); unsubReports(); };
  }, [firebaseUser]);

  // --- Helpers ---
  const formatTime = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (date.getDate() === now.getDate()) return `Hoje, ${timeStr}`;
    return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${timeStr}`;
  };

  const formatDateBr = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  }

  // --- Ações Principais ---

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempName.trim()) return;
    setUserName(tempName.trim());
    setUserShift(tempShift);
    localStorage.setItem('inv_app_name', tempName.trim());
    localStorage.setItem('inv_app_shift', tempShift);
    setIsLoginModalOpen(false);
  };

  const handleCloseShift = async () => {
    if (!reportDate || !firebaseUser) return;

    const shiftToClose = reportShift || userShift;
    const totalSold = items.reduce((acc, item) => acc + (item.sold || 0), 0);

    setConfirmModal({
      isOpen: true,
      title: 'Confirmar Fechamento',
      message: `Deseja encerrar o turno ${shiftToClose} do dia ${formatDateBr(reportDate)}? As vendas (Saídas) serão zeradas para o próximo turno.`,
      onConfirm: async () => {
        setLoading(true);
        try {
          const totalItems = items.reduce((acc, item) => acc + (item.quantity || 0), 0);

          const reportData = {
            date: reportDate,
            shift: shiftToClose,
            closedBy: userName,
            closedAt: serverTimestamp(),
            observations: reportObs,
            totalItems,
            totalSold,
            itemsSnapshot: items
          };

          await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'reports'), reportData);

          const batch = writeBatch(db);
          items.forEach(item => {
            const ref = doc(db, 'artifacts', appId, 'public', 'data', 'inventory', item.id);
            batch.update(ref, { sold: 0 });
          });
          await batch.commit();

          setReportObs('');
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          setIsCloseShiftModalOpen(false);
          alert("Turno fechado com sucesso! Saídas zeradas.");

        } catch (err) {
          console.error(err);
          alert("Erro ao fechar turno.");
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const updateQuantity = async (item: InventoryItem, newQuantity: number) => {
    if (newQuantity < 0) return;
    const diff = item.quantity - newQuantity;
    let newSold = item.sold || 0;
    if (diff > 0) newSold += diff;

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'inventory', item.id), {
      quantity: newQuantity,
      sold: newSold,
      updatedAt: serverTimestamp(),
      lastUpdatedBy: userName,
      lastShift: userShift
    });
  };

  const getNewDefaults = () => ['Agua', 'Cerveja 600ml', 'Cerveja LT', 'Longneck', 'Energéticos', 'refrigerante LT', 'Refrigerante kS'];

  const seedDefaultCategories = async () => {
    const defaults = getNewDefaults();
    const batch = writeBatch(db);
    defaults.forEach(name => {
      const ref = doc(collection(db, 'artifacts', appId, 'public', 'data', 'categories'));
      batch.set(ref, { name });
    });
    await batch.commit();
  };

  const resetCategoriesToDefault = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Atualizar Categorias',
      message: 'Deseja resetar as categorias para o padrão?',
      onConfirm: async () => {
        setLoading(true);
        try {
          const batch = writeBatch(db);
          categories.forEach(cat => batch.delete(doc(db, 'artifacts', appId, 'public', 'data', 'categories', cat.id)));
          getNewDefaults().forEach(name => batch.set(doc(collection(db, 'artifacts', appId, 'public', 'data', 'categories')), { name }));
          await batch.commit();
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) { console.error(err); } finally { setLoading(false); }
      }
    });
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName || !firebaseUser) return;
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'inventory'), {
      name: newItemName,
      category: newItemCategory || (categories[0]?.name || 'Geral'),
      quantity: parseInt(newItemQuantity) || 0,
      minStock: parseInt(newItemMinStock) || 5,
      sold: 0,
      updatedAt: serverTimestamp(),
      lastUpdatedBy: userName,
      lastShift: userShift
    });
    setNewItemName('');
    setNewItemQuantity('');
    setIsAddModalOpen(false);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'categories'), { name: newCatName });
    setNewCatName('');
  };

  const requestDeleteCategory = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Categoria',
      message: `Tem certeza?`,
      onConfirm: async () => {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'categories', id));
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const requestDeleteItem = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Item',
      message: 'Tem certeza?',
      onConfirm: async () => {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'inventory', id));
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const requestLogout = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Trocar Turno',
      message: 'Deseja sair e trocar de usuário?',
      onConfirm: () => {
        setUserName('');
        localStorage.removeItem('inv_app_name');
        localStorage.removeItem('inv_app_shift');
        setIsLoginModalOpen(true);
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'todos' || item.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [items, searchTerm, selectedCategory]);

  const dailySales = useMemo(() => {
    return items.filter(item => item.sold > 0);
  }, [items]);

  const totalDailySold = dailySales.reduce((acc, item) => acc + item.sold, 0);

  if (loading) return <div className={`flex h-screen items-center justify-center ${BRAND_TEXT} font-medium`}>Carregando Pedra de Sal...</div>;

  return (
    <div className="min-h-screen bg-stone-50 font-sans pb-20">

      {/* MODAL LOGIN */}
      <Modal isOpen={isLoginModalOpen} title="Identificação" persistent={true}>
        <div className="text-center mb-6">
          <div className="bg-stone-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-[#965A3E]">
             <ChefHat size={40} className="text-[#965A3E]" />
          </div>
          <h2 className="text-xl font-bold text-stone-800">Bem-vindo ao Pedra de Sal</h2>
          <p className="text-sm text-stone-500 mt-1">Controle de Estoque</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1">Seu Nome</label>
            <input 
              type="text" 
              placeholder="Ex: Yuri" 
              className={`w-full p-3 border-2 border-stone-200 rounded-xl text-lg text-center font-medium focus:border-[#965A3E] focus:ring-0 outline-none`}
              autoFocus
              value={tempName}
              onChange={e => setTempName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1">Turno Atual</label>
            <div className="grid grid-cols-3 gap-2">
              {['Manhã', 'Tarde', 'Noite'].map(shift => (
                <button
                  key={shift}
                  type="button"
                  onClick={() => setTempShift(shift)}
                  className={`py-3 rounded-lg text-sm font-bold border-2 transition-all ${
                    tempShift === shift 
                      ? `border-[#965A3E] bg-[#F5EBE0] ${BRAND_TEXT}` 
                      : 'border-stone-200 text-stone-400 hover:border-stone-300'
                  }`}
                >
                  {shift}
                </button>
              ))}
            </div>
          </div>
          <button disabled={!tempName.trim()} className={`w-full mt-4 ${BRAND_COLOR} ${BRAND_COLOR_HOVER} disabled:bg-stone-300 text-white py-3.5 rounded-xl font-bold text-lg shadow-lg transition-colors`}>
            Acessar Estoque
          </button>
        </form>
      </Modal>

      {/* MODAL CONFIRMAÇÃO */}
      <Modal isOpen={confirmModal.isOpen} onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} title={confirmModal.title}>
        <div className="text-center">
          <div className="mx-auto w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mb-4">
            <AlertTriangle className="text-amber-600" size={24} />
          </div>
          <p className="text-stone-700 mb-6 text-lg">{confirmModal.message}</p>
          <div className="flex gap-3">
            <button onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} className="flex-1 py-3 border border-stone-300 rounded-lg font-medium text-stone-700">Cancelar</button>
            <button onClick={confirmModal.onConfirm} className={`flex-1 py-3 ${BRAND_COLOR} text-white rounded-lg font-bold shadow-lg`}>Confirmar</button>
          </div>
        </div>
      </Modal>

      {/* HEADER */}
      <header className={`${BRAND_COLOR} text-white p-4 sticky top-0 z-30 shadow-xl`}>
        <div className="flex justify-between items-center mb-5">
          <div className="flex items-center gap-3">
            <div className="bg-white/90 p-1.5 rounded-full shadow-sm">
               <ChefHat className="text-[#965A3E]" size={24} />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight tracking-tight">Estoque <br/>Pedra de Sal</h1>
            </div>
          </div>
          {!isLoginModalOpen && (
             <div className="text-right" onClick={requestLogout}>
                <div className="text-xs text-white/80 font-medium">Olá, {userName}</div>
                <div className="flex items-center justify-end gap-1 text-[10px] bg-black/20 px-2 py-0.5 rounded-full mt-0.5 cursor-pointer">
                  <span>Turno {userShift}</span>
                  <RefreshCw size={8} />
                </div>
             </div>
          )}
        </div>

        <div className="flex gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/60" size={18} />
              <input 
                className="w-full pl-10 pr-4 py-2.5 bg-black/20 border border-white/10 rounded-lg text-white placeholder-white/60 focus:bg-black/30 focus:outline-none transition-all" 
                value={searchTerm} 
                onChange={e => setSearchTerm(e.target.value)} 
                placeholder="Buscar produto..." 
              />
            </div>

            {/* Botão LISTA DE COMPRAS (NOVO) */}
            <button 
              onClick={() => setIsShoppingListModalOpen(true)} 
              className="p-2.5 bg-[#7a4932] rounded-lg hover:bg-[#603825] text-white border border-white/10 shadow-md"
              title="Lista de Compras / Estoque Geral"
            >
              <ShoppingCart size={20} />
            </button>

            {/* Botão Resumo de Saídas */}
            <button 
              onClick={() => setIsDailySummaryOpen(true)} 
              className="p-2.5 bg-[#7a4932] rounded-lg hover:bg-[#603825] text-white border border-white/10 shadow-md"
              title="Saídas do Dia"
            >
              <ClipboardList size={20} />
            </button>

            {/* Botão FECHAR TURNO */}
            <button 
              onClick={() => setIsCloseShiftModalOpen(true)} 
              className="p-2.5 bg-red-800 rounded-lg hover:bg-red-900 text-white border border-red-700 shadow-md"
              title="Fechar Turno"
            >
              <LogOut size={20} />
            </button>

            <button onClick={() => setIsSettingsModalOpen(true)} className="p-2.5 bg-black/20 rounded-lg hover:bg-black/30 text-white border border-white/10"><Settings size={20} /></button>
            <button onClick={() => setIsAddModalOpen(true)} className="p-2.5 bg-white text-[#965A3E] rounded-lg hover:bg-gray-100 shadow-md font-bold"><PlusCircle size={20} /></button>
        </div>

        <div className="flex overflow-x-auto gap-2 pb-1 no-scrollbar -mx-4 px-4">
          <button onClick={() => setSelectedCategory('todos')} className={`whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${selectedCategory === 'todos' ? 'bg-white text-[#965A3E]' : 'bg-black/20 text-white/70'}`}>Todos</button>
          {categories.map(cat => (
            <button key={cat.id} onClick={() => setSelectedCategory(cat.name)} className={`whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${selectedCategory === cat.name ? 'bg-white text-[#965A3E]' : 'bg-black/20 text-white/70'}`}>{cat.name}</button>
          ))}
        </div>
      </header>

      {/* LISTA DE ITENS */}
      <main className="p-3 space-y-3 max-w-2xl mx-auto">
        {filteredItems.length === 0 && !isLoginModalOpen && <div className="text-center py-12 text-stone-400"><p>Nenhum item encontrado no estoque.</p></div>}

        {filteredItems.map(item => (
          <div key={item.id} className="bg-white rounded-xl p-3 shadow-sm border border-stone-100 flex flex-col gap-3 transition-all hover:shadow-md">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-stone-800 text-lg leading-tight">{item.name}</h3>
                <div className="flex items-center gap-2 mt-1">
                   <span className="text-[10px] font-bold uppercase tracking-wide bg-stone-100 text-stone-500 px-2 py-0.5 rounded">{item.category}</span>
                   <span className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${item.sold > 0 ? 'bg-red-100 text-red-600' : 'bg-stone-100 text-stone-400'}`}>
                     {item.sold > 0 ? <ArrowDownRight size={10} /> : null}
                     Saídas: {item.sold || 0}
                   </span>
                </div>
              </div>
              <button onClick={() => requestDeleteItem(item.id)} className="text-stone-300 p-2 hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
            </div>
            <div className="flex items-center justify-between bg-stone-50 rounded-lg p-1.5 border border-stone-100">
              <button 
                onClick={() => updateQuantity(item, item.quantity - 1)} 
                className="w-12 h-12 flex items-center justify-center bg-white border border-stone-200 rounded-lg text-red-500 active:bg-red-50 active:scale-95 transition-all shadow-sm"
              >
                <Minus size={24} />
              </button>
              <div className="flex flex-col items-center justify-center w-28 cursor-pointer" onClick={() => {
                  setEditingId(item.id);
                  setEditValue(item.quantity.toString());
              }}>
                {editingId === item.id ? (
                  <input 
                    type="number" 
                    autoFocus
                    className={`w-20 text-center text-2xl font-bold bg-white border-2 ${BRAND_BORDER} rounded outline-none`}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => {
                      const val = parseInt(editValue);
                      if(!isNaN(val)) updateQuantity(item, val);
                      setEditingId(null);
                    }}
                  />
                ) : (
                  <>
                    <span className={`text-3xl font-bold ${item.quantity <= item.minStock ? 'text-red-600' : 'text-stone-800'}`}>
                      {item.quantity}
                    </span>
                    {(item.lastUpdatedBy || item.updatedAt) && (
                       <div className="flex items-center gap-1 text-[9px] text-stone-400 mt-[-2px] whitespace-nowrap">
                         {item.lastUpdatedBy && <span>{item.lastUpdatedBy}</span>}
                         {item.lastShift && <span>({item.lastShift})</span>}
                         {!item.lastUpdatedBy && !item.lastShift && <span>Atualizado</span>}
                       </div>
                    )}
                  </>
                )}
              </div>
              <button 
                onClick={() => updateQuantity(item, item.quantity + 1)} 
                className={`w-12 h-12 flex items-center justify-center ${BRAND_COLOR} text-white rounded-lg shadow-md active:scale-95 transition-all`}
              >
                <Plus size={24} />
              </button>
            </div>
            {item.updatedAt && <div className="text-[10px] text-right text-stone-400 px-1 italic">{formatTime(item.updatedAt)}</div>}
          </div>
        ))}
      </main>

      {/* MODAL LISTA DE COMPRAS / ESTOQUE GERAL (NOVO) */}
      <Modal isOpen={isShoppingListModalOpen} onClose={() => setIsShoppingListModalOpen(false)} title="Estoque Geral / Compras">
         <div className="space-y-6">
           {categories.length === 0 ? (
             <div className="text-center text-gray-400 py-4">Nenhuma categoria encontrada.</div>
           ) : (
             categories.map(cat => {
               const catItems = items.filter(i => i.category === cat.name);
               if (catItems.length === 0) return null; // Não mostra categoria vazia

               return (
                 <div key={cat.id} className="border rounded-lg overflow-hidden">
                   <div className="bg-stone-100 px-3 py-2 font-bold text-stone-700 uppercase text-xs border-b">
                     {cat.name}
                   </div>
                   <div className="divide-y divide-stone-100">
                     {catItems.map(item => {
                       const isLowStock = item.quantity <= item.minStock;
                       return (
                         <div key={item.id} className={`flex justify-between items-center p-3 bg-white ${isLowStock ? 'bg-red-50' : ''}`}>
                           <div>
                             <div className="font-medium text-stone-800 text-sm">{item.name}</div>
                             {isLowStock && (
                               <div className="text-[10px] text-red-600 font-bold flex items-center gap-1 mt-0.5">
                                 <AlertTriangle size={10} /> COMPRAR (Mín: {item.minStock})
                               </div>
                             )}
                           </div>
                           <div className="text-right">
                             <div className={`text-lg font-bold ${isLowStock ? 'text-red-600' : 'text-stone-700'}`}>
                               {item.quantity}
                             </div>
                             <div className="text-[10px] text-gray-400">unid.</div>
                           </div>
                         </div>
                       );
                     })}
                   </div>
                 </div>
               );
             })
           )}
           <div className="text-center pt-4">
             <p className="text-xs text-gray-400">Fim da lista</p>
           </div>
         </div>
      </Modal>

      {/* MODAL DE SAÍDAS DO DIA */}
      <Modal isOpen={isDailySummaryOpen} onClose={() => setIsDailySummaryOpen(false)} title="Saídas de Hoje (Ao Vivo)">
         {dailySales.length === 0 ? (
           <div className="text-center text-stone-400 py-8">
             <ClipboardList className="mx-auto mb-2 opacity-50" size={48} />
             <p>Nenhuma saída registrada neste turno ainda.</p>
           </div>
         ) : (
           <div className="space-y-4">
             <div className="bg-red-50 p-4 rounded-xl border border-red-100 flex justify-between items-center">
               <span className="text-red-800 font-medium">Total Vendido Agora</span>
               <span className="text-2xl font-bold text-red-600">{totalDailySold}</span>
             </div>

             <div className="border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-stone-100 text-stone-600 font-bold">
                    <tr>
                      <th className="p-3 text-left">Produto</th>
                      <th className="p-3 text-right">Qtd.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {dailySales.map(item => (
                      <tr key={item.id} className="bg-white">
                         <td className="p-3 text-stone-800 font-medium">{item.name}</td>
                         <td className="p-3 text-right font-bold text-red-600">{item.sold}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
             </div>
           </div>
         )}
      </Modal>

      {/* MODAL FECHAR TURNO */}
      <Modal isOpen={isCloseShiftModalOpen} onClose={() => setIsCloseShiftModalOpen(false)} title="Fechar Turno">
         <div className="space-y-4">
           <div className="bg-amber-50 p-4 rounded-lg text-sm text-amber-800 border border-amber-200 flex gap-3">
             <AlertTriangle className="shrink-0" size={20} />
             <div>
               <span className="font-bold block mb-1">Atenção!</span>
               Isso vai salvar a contagem atual no histórico e <strong>ZERA AS SAÍDAS</strong> para o próximo turno.
             </div>
           </div>

           <div className="grid grid-cols-2 gap-3">
             <div>
               <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1">Data</label>
               <input type="date" className="w-full p-2 border rounded bg-stone-50 outline-none text-sm" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
             </div>
             <div>
                <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1">Turno</label>
                <select className="w-full p-2 border rounded bg-stone-50 outline-none text-sm" value={reportShift} onChange={(e) => setReportShift(e.target.value)}>
                  <option value="">{userShift}</option>
                  <option value="Manhã">Manhã</option>
                  <option value="Tarde">Tarde</option>
                  <option value="Noite">Noite</option>
                </select>
             </div>
           </div>

           <div>
             <label className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1">Observações (Opcional)</label>
             <div className="relative">
                <MessageSquare className="absolute left-3 top-3 text-gray-400" size={16} />
                <textarea 
                  className="w-full pl-10 p-3 border rounded-lg bg-stone-50 outline-none focus:ring-2 focus:ring-[#965A3E] text-sm"
                  rows={3}
                  placeholder="Ex: Quebrou 1 taça; Faltou gelo..."
                  value={reportObs}
                  onChange={(e) => setReportObs(e.target.value)}
                />
             </div>
           </div>

           <div className="flex justify-between items-center bg-stone-100 p-3 rounded-lg">
              <span className="text-stone-600 font-medium">Total de Saídas do Turno:</span>
              <span className="text-xl font-bold text-red-600">{totalDailySold}</span>
           </div>

           <button 
             onClick={handleCloseShift}
             className={`w-full bg-red-700 hover:bg-red-800 text-white py-3.5 rounded-lg font-bold shadow-lg flex items-center justify-center gap-2 transition-colors`}
           >
             <CheckCircle2 size={20} /> Confirmar Fechamento
           </button>
         </div>
      </Modal>

      {/* MODAL HISTÓRICO */}
      <Modal isOpen={isHistoryModalOpen} onClose={() => setIsHistoryModalOpen(false)} title="Histórico de Fechamentos">
         {reports.length === 0 ? (
           <div className="text-center text-gray-400 py-8">Nenhum turno fechado ainda.</div>
         ) : (
           <div className="space-y-3">
             {reports.map(report => (
               <div key={report.id} className="border rounded-lg overflow-hidden shadow-sm">
                 <div 
                   className="bg-stone-50 p-3 flex justify-between items-center cursor-pointer hover:bg-stone-100 transition-colors"
                   onClick={() => setExpandedReportId(expandedReportId === report.id ? null : report.id)}
                 >
                    <div>
                      <div className="font-bold text-stone-800 flex items-center gap-2">
                        <Calendar size={14} className="text-[#965A3E]"/> 
                        {formatDateBr(report.date)} 
                        <span className={`text-xs font-bold px-2 py-0.5 rounded ${report.shift === 'Noite' ? 'bg-indigo-100 text-indigo-700' : 'bg-orange-100 text-orange-700'}`}>
                          {report.shift}
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-500 mt-1 flex items-center gap-1">
                        <User size={10} /> Fechado por {report.closedBy}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-red-600">Saídas: {report.totalSold}</div>
                      {expandedReportId === report.id ? <ChevronUp size={16} className="text-gray-400 inline ml-1" /> : <ChevronDown size={16} className="text-gray-400 inline ml-1" />}
                    </div>
                 </div>

                 {/* Detalhes do Relatório Expandido */}
                 {expandedReportId === report.id && (
                   <div className="bg-white p-3 border-t text-sm animate-fade-in">
                     {report.observations && (
                       <div className="mb-3 bg-yellow-50 p-2 rounded border border-yellow-100 text-yellow-800 text-xs italic flex gap-2">
                         <MessageSquare size={14} /> "{report.observations}"
                       </div>
                     )}

                     <div className="max-h-60 overflow-y-auto">
                       <table className="w-full">
                         <thead className="text-left text-xs text-gray-500 border-b bg-gray-50 sticky top-0">
                           <tr>
                             <th className="pb-1 pl-2">Item</th>
                             <th className="pb-1 text-right">Estoque Final</th>
                             <th className="pb-1 text-right pr-2">Vendido</th>
                           </tr>
                         </thead>
                         <tbody>
                           {report.itemsSnapshot.map((item, idx) => (
                             <tr key={idx} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                               <td className="py-1.5 pl-2 text-gray-700">{item.name}</td>
                               <td className="py-1.5 text-right font-medium text-gray-500">{item.quantity}</td>
                               <td className={`py-1.5 text-right pr-2 font-bold ${item.sold > 0 ? 'text-red-600' : 'text-gray-300'}`}>
                                 {item.sold > 0 ? item.sold : '-'}
                               </td>
                             </tr>
                           ))}
                         </tbody>
                       </table>
                     </div>
                   </div>
                 )}
               </div>
             ))}
           </div>
         )}
      </Modal>

      {/* MODAL SETTINGS */}
      <Modal isOpen={isSettingsModalOpen} onClose={() => setIsSettingsModalOpen(false)} title="Configurações">
        <div className="space-y-6">

          {/* Botão Histórico */}
          <button 
             onClick={() => { setIsSettingsModalOpen(false); setIsHistoryModalOpen(true); }}
             className="w-full py-3 bg-stone-100 text-stone-700 font-bold rounded-lg border border-stone-200 flex items-center justify-center gap-2 hover:bg-stone-200 transition-colors"
          >
            <FileText size={18} /> Ver Histórico de Fechamentos
          </button>

          <hr className="border-stone-100" />

          <div>
            <h4 className="text-sm font-bold text-stone-900 uppercase tracking-wide mb-2">Categorias</h4>
            <div className="flex gap-2 mb-3">
                <button 
                  onClick={resetCategoriesToDefault}
                  className="flex-1 py-2 bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-sm font-bold flex items-center justify-center gap-2 hover:bg-purple-200 transition-colors"
                >
                  <RotateCcw size={16} /> Restaurar Categorias
                </button>
            </div>
            <form onSubmit={handleAddCategory} className="flex gap-2 mb-3">
              <input className="flex-1 p-2 border rounded-lg bg-stone-50 outline-none focus:ring-2 focus:ring-[#965A3E]" placeholder="Nova..." value={newCatName} onChange={e => setNewCatName(e.target.value)} />
              <button className="bg-green-600 text-white px-4 rounded-lg font-medium shadow-sm">Add</button>
            </form>
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <span key={cat.id} className="inline-flex items-center gap-1 bg-stone-100 px-2 py-1 rounded text-sm text-stone-700 border border-stone-200">
                  {cat.name}
                  <button onClick={() => requestDeleteCategory(cat.id)} className="text-stone-400 hover:text-red-500"><X size={14} /></button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* MODAL NOVO PRODUTO */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Novo Produto">
        <form onSubmit={handleAddItem} className="space-y-4">
          <div><label className="block text-sm font-medium text-stone-600 mb-1">Nome do Produto</label><input className="w-full p-3 border rounded-lg bg-stone-50 outline-none focus:ring-2 focus:ring-[#965A3E]" placeholder="Ex: Heineken" required value={newItemName} onChange={e => setNewItemName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-sm font-medium text-stone-600 mb-1">Categoria</label><select className="w-full p-3 border rounded-lg bg-stone-50 outline-none" value={newItemCategory} onChange={e => setNewItemCategory(e.target.value)}>{categories.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}</select></div>
            <div><label className="block text-sm font-medium text-stone-600 mb-1">Alerta Mínimo</label><input type="number" className="w-full p-3 border rounded-lg bg-stone-50 outline-none" value={newItemMinStock} onChange={e => setNewItemMinStock(e.target.value)} /></div>
          </div>
          <div><label className="block text-sm font-medium text-stone-600 mb-1">Quantidade Inicial</label><input type="number" className="w-full p-3 border rounded-lg bg-stone-50 outline-none" placeholder="0" value={newItemQuantity} onChange={e => setNewItemQuantity(e.target.value)} /></div>
          <button className={`w-full ${BRAND_COLOR} text-white py-3 rounded-lg font-bold shadow-lg`}>Adicionar</button>
        </form>
      </Modal>
    </div>
  );
}