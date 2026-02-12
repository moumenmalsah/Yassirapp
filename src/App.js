/* global __firebase_config, __app_id, __initial_auth_token */
import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, collection, doc, onSnapshot, deleteDoc, addDoc, updateDoc, setDoc } from 'firebase/firestore';
import { 
  UserPlus, Users, FileText, Trash2, Printer, Briefcase, 
  FileCheck, Search, LayoutDashboard, Database, Calculator, AlertCircle, Pencil, X, Calendar, CheckSquare, Square, ShieldCheck, Lock
} from 'lucide-react';

// --- CONFIGURATION COMMUNE HASSI BERKANE ---
const SALAIRES = {
  "Ouvrier Qualifié": 105.40,
  "Ouvrière Qualifiée": 105.40,
  "Ouvrier Spécialisé": 100.40,
  "Ouvrière Spécialisée": 100.40,
  "Ouvrier Non Spécialisé": 93.00,
  "Ouvrière Non Spécialisée": 93.00
};

const FONCTIONS = [
  "Secrétariat au bureau d’ordre",
  "Secrétaire au bureau d’état civil",
  "Service de recette",
  "La légalisation de la signature et la certification des documents conforme à l’original",
  "Conducteur d’automobile de service",
  "Conducteur d’automobile de service et des ambulances de la commune et du centre hospitalier de HASSI BERKANE et camion à usage de ramassage des ordures ménagères.",
  "Conducteur d’engin (trax) de la commune",
  "Nettoyage de la maison communale",
  "Gardien de parc automobile de la commune",
  "Ramassage des ordures ménagères du centre communal",
  "Service du parc automobile communal",
  "Agent entretien et réparation du réseau électrique communal"
];

const MOIS_FR = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin", 
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

const APP_PASSWORD = "Yassir2026@";

const getFirebaseConfig = () => {
  try {
    const config = typeof window !== 'undefined' ? window.__firebase_config : undefined;
    if (config) {
      const parsed = typeof config === 'string' ? JSON.parse(config) : config;
      if (parsed && parsed.apiKey && parsed.apiKey !== "") return parsed;
    }
  } catch (e) {}
  return null;
};

const firebaseConfig = getFirebaseConfig();
let app, auth, db;

if (firebaseConfig) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (e) {
    console.error("Erreur Firebase:", e);
  }
}

const appId = (typeof window !== 'undefined' && window.__app_id) ? window.__app_id : 'hassi-berkane-v1';

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [loginError, setLoginError] = useState("");
  
  const [user, setUser] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [activeTab, setActiveTab] = useState('list');
  const [loading, setLoading] = useState(true);
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFirebaseMode, setIsFirebaseMode] = useState(!!(firebaseConfig && auth && db));
  const [editingId, setEditingId] = useState(null);
  const [tailwindLoaded, setTailwindLoaded] = useState(false);
  
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  
  const [monthlyData, setMonthlyData] = useState({
    workedDays: [],
    manualNbJours: "",
    numActe: "33",
    datePrise: "",
    dateFin: "",
    dateEng: ""
  });
  
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  
  const initialFormState = {
    nom: '', prenom: '', cin: '', rib: '', codeBudget: '1020201014',
    emploi: 'Ouvrier Spécialisé', fonction: FONCTIONS[5], 
    rcarEnabled: false
  };

  const [formData, setFormData] = useState(initialFormState);

  // Vérifier si déjà connecté (via localStorage pour la session courante)
  useEffect(() => {
    const sessionAuth = localStorage.getItem('jamaa_auth_session');
    if (sessionAuth === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  // Injection de Tailwind
  useEffect(() => {
    if (typeof document !== 'undefined' && !document.getElementById('tailwind-cdn-script')) {
      const script = document.createElement('script');
      script.id = 'tailwind-cdn-script';
      script.src = "https://cdn.tailwindcss.com";
      script.onload = () => setTailwindLoaded(true);
      document.head.appendChild(script);
    } else {
      setTailwindLoaded(true);
    }
  }, []);

  // Authentification Firebase
  useEffect(() => {
    if (!isAuthenticated) return;

    const initAuth = async () => {
      if (isFirebaseMode && auth) {
        try {
          const token = typeof window !== 'undefined' ? window.__initial_auth_token : undefined;
          if (token) await signInWithCustomToken(auth, token);
          else await signInAnonymously(auth);
          const unsubscribe = onAuthStateChanged(auth, (u) => {
            if (u) setUser(u);
            else { setIsFirebaseMode(false); setUser({ uid: 'local-user' }); }
          });
          return () => unsubscribe();
        } catch (err) {
          setIsFirebaseMode(false);
          setUser({ uid: 'local-user' });
          setLoading(false);
        }
      } else {
        setIsFirebaseMode(false);
        setUser({ uid: 'local-user' });
        setLoading(false);
      }
    };
    initAuth();
  }, [isFirebaseMode, isAuthenticated]);

  // Écoute des employés
  useEffect(() => {
    if (!user || !isAuthenticated) return;
    if (isFirebaseMode && db) {
      const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'employees');
      const unsubscribe = onSnapshot(colRef, (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setEmployees(data.sort((a, b) => (a.nom || '').localeCompare(b.nom || '')));
        setLoading(false);
      }, () => { setIsFirebaseMode(false); setLoading(false); });
      return () => unsubscribe();
    } else {
      const saved = localStorage.getItem('hassi_berkane_data');
      if (saved) setEmployees(JSON.parse(saved));
      setLoading(false);
    }
  }, [user, isFirebaseMode, isAuthenticated]);

  // Charger les données du mois
  useEffect(() => {
    if (!user || !selectedEmpId || !isAuthenticated) return;
    const key = `monthly_${selectedEmpId}_${selectedYear}_${selectedMonth}`;
    setLoadingAttendance(true);
    const mplus = selectedMonth + 1;
    const defaultPrise = `${selectedYear}-${mplus < 10 ? '0' + mplus : mplus}-01`;
    const lastDayNum = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const defaultFin = `${selectedYear}-${mplus < 10 ? '0' + mplus : mplus}-${lastDayNum}`;
    const defaultEng = `${selectedYear}-${mplus < 10 ? '0' + mplus : mplus}-02`;

    if (isFirebaseMode && db) {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'monthly_records', key);
      const unsubscribe = onSnapshot(docRef, (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setMonthlyData({
            workedDays: d.workedDays || [],
            manualNbJours: d.manualNbJours || "",
            numActe: d.numActe || "33",
            datePrise: d.datePrise || defaultPrise,
            dateFin: d.dateFin || defaultFin,
            dateEng: d.dateEng || defaultEng
          });
        } else {
          setMonthlyData({ workedDays: [], manualNbJours: "", numActe: "33", datePrise: defaultPrise, dateFin: defaultFin, dateEng: defaultEng });
        }
        setLoadingAttendance(false);
      });
      return () => unsubscribe();
    } else {
      const local = localStorage.getItem('hassi_berkane_monthly');
      const store = local ? JSON.parse(local) : {};
      const d = store[key] || { workedDays: [], manualNbJours: "", numActe: "33", datePrise: defaultPrise, dateFin: defaultFin, dateEng: defaultEng };
      setMonthlyData(d);
      setLoadingAttendance(false);
    }
  }, [user, selectedEmpId, selectedMonth, selectedYear, isFirebaseMode, isAuthenticated]);

  const saveMonthly = async (newData) => {
    if (!selectedEmpId) return;
    const key = `monthly_${selectedEmpId}_${selectedYear}_${selectedMonth}`;
    const finalData = { ...newData, employeeId: selectedEmpId, month: selectedMonth, year: selectedYear, updatedAt: new Date().toISOString() };
    if (isFirebaseMode && db) {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'monthly_records', key), finalData, { merge: true });
      } catch (e) { console.error(e); }
    } else {
      const local = localStorage.getItem('hassi_berkane_monthly');
      const store = local ? JSON.parse(local) : {};
      store[key] = finalData;
      localStorage.setItem('hassi_berkane_monthly', JSON.stringify(store));
    }
    setMonthlyData(newData);
  };

  const current = useMemo(() => {
    const emp = employees.find(e => e.id === selectedEmpId);
    return emp || employees[0];
  }, [employees, selectedEmpId]);

  const isFemale = useMemo(() => current?.emploi?.toLowerCase().includes('ouvrière'), [current]);
  const prefix = isFemale ? 'Mme' : 'M.';
  const salutation = isFemale ? 'madame' : 'monsieur';
  const gradeText = current?.emploi?.toLowerCase() || 'ouvrier spécialisé';

  const nbJoursEffectifs = monthlyData.manualNbJours !== "" ? parseFloat(monthlyData.manualNbJours) : monthlyData.workedDays.length;
  const dailyRate = current ? (SALAIRES[current.emploi] || 0) : 0;
  const totalBrut = (nbJoursEffectifs * dailyRate).toFixed(2);
  const rcarAmount = current?.rcarEnabled ? (parseFloat(totalBrut) * 0.06).toFixed(2) : "0.00";
  const totalNet = (parseFloat(totalBrut) - parseFloat(rcarAmount)).toFixed(2);
  const displayPeriodText = `${MOIS_FR[selectedMonth]} ${selectedYear}`;
  const daysInMonthNum = new Date(selectedYear, selectedMonth + 1, 0).getDate();

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    const entry = { ...formData, updatedAt: new Date().toISOString() };
    if (editingId) {
      if (isFirebaseMode && db) await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'employees', editingId), entry);
      else {
        const updated = employees.map(emp => emp.id === editingId ? { ...emp, ...entry } : emp);
        setEmployees(updated); localStorage.setItem('hassi_berkane_data', JSON.stringify(updated));
      }
    } else {
      const newEntry = { ...entry, createdAt: new Date().toISOString() };
      if (isFirebaseMode && db) await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'employees'), newEntry);
      else {
        const updated = [...employees, { ...newEntry, id: Date.now().toString() }];
        setEmployees(updated); localStorage.setItem('hassi_berkane_data', JSON.stringify(updated));
      }
    }
    cancelEdit(); setActiveTab('list');
  };

  const cancelEdit = () => { setFormData(initialFormState); setEditingId(null); };

  const filteredEmployees = useMemo(() => {
    return employees.filter(e => `${e.nom} ${e.prenom} ${e.cin}`.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [employees, searchTerm]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (passwordInput === APP_PASSWORD) {
      setIsAuthenticated(true);
      localStorage.setItem('jamaa_auth_session', 'true');
      setLoginError("");
    } else {
      setLoginError("Mot de passe incorrect");
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('jamaa_auth_session');
  };

  // --- ÉCRAN DE CONNEXION ---
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden p-10 text-center">
          <div className="bg-blue-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-lg shadow-blue-600/30">
            <Lock size={40} className="text-white" />
          </div>
          <h1 className="text-2xl font-black text-slate-800 mb-2 uppercase tracking-tighter">Accès Réservé</h1>
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mb-8">Commune de Hassi Berkane</p>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <input 
                type="password" 
                placeholder="Mot de passe" 
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold text-center"
                autoFocus
              />
            </div>
            {loginError && <p className="text-red-500 text-xs font-bold uppercase tracking-tight">{loginError}</p>}
            <button 
              type="submit" 
              className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-500/30 hover:bg-blue-700 transition-all active:scale-95"
            >
              Se Connecter
            </button>
          </form>
          <p className="mt-8 text-[10px] text-slate-300 font-bold uppercase">Système de Gestion du Personnel v2.0</p>
        </div>
      </div>
    );
  }

  if (loading || !tailwindLoaded) return (
    <div className="h-screen flex items-center justify-center bg-slate-50 font-sans">
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col md:flex-row font-sans text-slate-900 overflow-hidden text-left">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-80 bg-slate-900 text-white p-6 print:hidden shadow-xl shrink-0 h-auto md:h-screen overflow-y-auto">
        <div className="mb-10 text-center border-b border-slate-700 pb-6 relative group">
          <div className="bg-blue-600 p-3 rounded-2xl inline-block mb-3 shadow-lg"><Briefcase size={28} /></div>
          <h1 className="text-xl font-black tracking-tighter uppercase leading-tight">Hassi Berkane</h1>
          <p className="text-[10px] uppercase font-bold text-blue-400 mt-1">Espace Administratif</p>
          <button 
            onClick={handleLogout}
            className="absolute -top-2 -right-2 p-2 text-slate-500 hover:text-red-500 transition-colors"
            title="Déconnexion"
          >
            <X size={18} />
          </button>
        </div>
        
        <nav className="space-y-1">
          <button onClick={() => { setActiveTab('list'); cancelEdit(); }} className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${activeTab === 'list' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Users size={18}/> <span className="text-sm font-bold">Registre des Agents</span>
          </button>
          <button onClick={() => { setActiveTab('add'); cancelEdit(); }} className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${activeTab === 'add' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800'}`}>
            <UserPlus size={18}/> <span className="text-sm font-bold">Inscrire un Agent</span>
          </button>
          <div className="pt-8 pb-3 px-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-left text-slate-400">Documents Mensuels</div>
          <button onClick={() => { setActiveTab('decision'); if(!selectedEmpId) setSelectedEmpId(employees[0]?.id); }} className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${activeTab === 'decision' ? 'bg-blue-600 shadow-lg text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
            <FileCheck size={18}/> <span className="text-sm font-bold">Décision</span>
          </button>
          <button onClick={() => { setActiveTab('engagement'); if(!selectedEmpId) setSelectedEmpId(employees[0]?.id); }} className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${activeTab === 'engagement' ? 'bg-blue-600 shadow-lg text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
            <FileText size={18}/> <span className="text-sm font-bold">Engagement</span>
          </button>
          <button onClick={() => { setActiveTab('liquidation'); if(!selectedEmpId) setSelectedEmpId(employees[0]?.id); }} className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${activeTab === 'liquidation' ? 'bg-blue-600 shadow-lg text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Calculator size={18}/> <span className="text-sm font-bold">Liquidation</span>
          </button>
        </nav>
      </aside>

      {/* Main Area */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto h-screen print:h-auto print:p-0">
        
        {activeTab === 'list' && (
          <div className="max-w-6xl mx-auto">
            <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-left">
              <div><h2 className="text-4xl font-black text-slate-800 tracking-tighter uppercase">Registre</h2></div>
              <div className="relative group w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={20}/>
                <input type="text" placeholder="Nom ou CIN..." className="pl-12 pr-6 py-4 bg-white border border-slate-100 rounded-2xl outline-none w-full shadow-sm focus:ring-4 focus:ring-blue-500/10 font-medium" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              </div>
            </header>
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8 text-left">
              {filteredEmployees.map((e) => (
                <div key={e.id} className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-50 hover:shadow-2xl transition-all group relative overflow-hidden">
                  <div className="flex justify-between items-start mb-6">
                    <div className="bg-blue-50 text-blue-600 px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase font-arial">{e.cin}</div>
                    <div className="flex gap-2">
                      <button onClick={() => { setFormData(e); setEditingId(e.id); setActiveTab('add'); }} className="p-2 text-slate-300 hover:text-blue-500 bg-slate-50 rounded-xl transition-all"><Pencil size={18}/></button>
                      <button onClick={() => { if(window.confirm("Supprimer cet agent ?")) {
                         if (isFirebaseMode) deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'employees', e.id));
                         else {
                            const updated = employees.filter(emp => emp.id !== e.id);
                            setEmployees(updated);
                            localStorage.setItem('hassi_berkane_data', JSON.stringify(updated));
                         }
                      }}} className="p-2 text-slate-200 hover:text-red-500 bg-slate-50 rounded-xl transition-all"><Trash2 size={20}/></button>
                    </div>
                  </div>
                  <h4 className="text-2xl font-black text-slate-800 leading-tight mb-1">{e.nom} {e.prenom}</h4>
                  <p className="text-sm text-blue-600 font-bold mb-4 uppercase">{e.emploi}</p>
                  <button onClick={() => { setSelectedEmpId(e.id); setActiveTab('decision'); }} className="w-full bg-slate-900 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-lg">Gérer le mois</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'add' && (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white p-10 md:p-16 rounded-[3.5rem] shadow-sm border border-slate-50 text-left">
              <h2 className="text-3xl font-black text-slate-800 mb-8 tracking-tight">{editingId ? "Modification" : "Nouvel Agent"}</h2>
              <form onSubmit={handleSaveEmployee} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <input required placeholder="NOM" value={formData.nom} onChange={v => setFormData({...formData, nom: v.target.value.toUpperCase()})} className="px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold w-full"/>
                  <input required placeholder="Prénom" value={formData.prenom} onChange={v => setFormData({...formData, prenom: v.target.value})} className="px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold w-full"/>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <input required placeholder="CIN" value={formData.cin} onChange={v => setFormData({...formData, cin: v.target.value.toUpperCase()})} className="px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold w-full font-arial"/>
                  <input required placeholder="RIB" value={formData.rib} onChange={v => setFormData({...formData, rib: v.target.value})} className="px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold w-full font-arial"/>
                </div>
                <select value={formData.emploi} onChange={v => setFormData({...formData, emploi: v.target.value})} className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold cursor-pointer">
                  {Object.keys(SALAIRES).map(s => <option key={s} value={s}>{s} ({SALAIRES[s]} dh/j)</option>)}
                </select>
                <select value={formData.fonction} onChange={v => setFormData({...formData, fonction: v.target.value})} className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold text-sm cursor-pointer">
                  {FONCTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
                <input required placeholder="Budget" value={formData.codeBudget} onChange={v => setFormData({...formData, codeBudget: v.target.value})} className="px-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 font-bold w-full font-arial"/>
                <div className="flex items-center gap-3 p-4 bg-blue-50/50 rounded-2xl">
                  <input type="checkbox" id="rcar" checked={formData.rcarEnabled} onChange={e => setFormData({...formData, rcarEnabled: e.target.checked})} className="w-5 h-5 accent-blue-600" />
                  <label htmlFor="rcar" className="text-sm font-bold text-slate-700 cursor-pointer uppercase">Assujetti au R.C.A.R (6%)</label>
                </div>
                <div className="flex gap-4">
                  {editingId && <button type="button" onClick={cancelEdit} className="flex-1 bg-slate-100 text-slate-500 py-5 rounded-[2rem] font-black text-xs uppercase hover:bg-red-50 hover:text-white transition-all">Annuler</button>}
                  <button type="submit" className="flex-[2] bg-blue-600 text-white py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest shadow-xl hover:bg-blue-700 transition-all">Enregistrer</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DOCUMENTS TAB */}
        {(activeTab === 'decision' || activeTab === 'engagement' || activeTab === 'liquidation') && (
          <div className="max-w-6xl mx-auto pb-20">
            {/* Toolbar Document */}
            <div className="mb-8 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-50 print:hidden text-left relative overflow-hidden">
              {loadingAttendance && <div className="absolute top-0 left-0 w-full h-1 bg-blue-100 overflow-hidden"><div className="w-full h-full bg-blue-600 animate-pulse"></div></div>}
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 text-left">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-4">Agent concerné</label>
                  <select value={selectedEmpId || ''} onChange={e => setSelectedEmpId(e.target.value)} className="w-full p-4 bg-slate-50 border-none rounded-2xl outline-none font-bold text-slate-700">
                    {employees.map(e => <option key={e.id} value={e.id}>{e.nom} {e.prenom}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-4">Mois</label>
                  <select value={selectedMonth} onChange={e => setSelectedMonth(parseInt(e.target.value))} className="w-full p-4 bg-slate-50 border-none rounded-2xl outline-none font-bold">
                    {MOIS_FR.map((m, i) => <option key={i} value={i}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-4">Exercice (Année)</label>
                  <input type="number" value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} className="w-full p-4 bg-slate-50 border-none rounded-2xl outline-none font-bold text-center font-arial"/>
                </div>
              </div>

              {/* Champs Administratifs Mensuels */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8 bg-blue-50/30 p-6 rounded-3xl border border-blue-50">
                <div>
                  <label className="block text-[10px] font-black text-blue-600 uppercase mb-2 ml-4 italic">N° Acte (Seul)</label>
                  <input type="text" value={monthlyData.numActe} onChange={e => saveMonthly({...monthlyData, numActe: e.target.value})} className="w-full p-3 bg-white border-none rounded-xl outline-none font-bold text-center font-arial" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-blue-600 uppercase mb-2 ml-4 italic">Prise de service</label>
                  <input type="date" value={monthlyData.datePrise} onChange={e => saveMonthly({...monthlyData, datePrise: e.target.value})} className="w-full p-3 bg-white border-none rounded-xl outline-none font-bold font-arial" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-blue-600 uppercase mb-2 ml-4 italic">Fin de service</label>
                  <input type="date" value={monthlyData.dateFin} onChange={e => saveMonthly({...monthlyData, dateFin: e.target.value})} className="w-full p-3 bg-white border-none rounded-xl outline-none font-bold font-arial" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-blue-600 uppercase mb-2 ml-4 italic">Date Lettre Eng.</label>
                  <input type="date" value={monthlyData.dateEng} onChange={e => saveMonthly({...monthlyData, dateEng: e.target.value})} className="w-full p-3 bg-white border-none rounded-xl outline-none font-bold font-arial" />
                </div>
              </div>

              {/* Calendrier / Jours */}
              <div className="border-t border-slate-50 pt-8 text-left">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                  <h3 className="text-sm font-black text-slate-800 uppercase flex items-center gap-3"><Calendar size={20} className="text-blue-500"/> Pointage Journalier</h3>
                  <div className="flex items-center gap-4">
                    <input type="number" placeholder="Nb jours manuel" value={monthlyData.manualNbJours} onChange={e => saveMonthly({...monthlyData, manualNbJours: e.target.value})} className="p-2 border rounded-xl w-40 font-bold text-center font-arial" />
                    <button onClick={() => saveMonthly({...monthlyData, workedDays: Array.from({length: daysInMonthNum}, (_,i)=>i+1), manualNbJours: ""})} className="text-[9px] font-black uppercase text-blue-600 bg-blue-50 px-4 py-2 rounded-xl hover:bg-blue-600 hover:text-white transition-all">Mois complet</button>
                    <button onClick={() => saveMonthly({...monthlyData, workedDays: [], manualNbJours: ""})} className="text-[9px] font-black uppercase text-slate-400 bg-slate-50 px-4 py-2 rounded-xl">Vider</button>
                  </div>
                </div>

                <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-11 lg:grid-cols-16 gap-3 mt-6">
                  {Array.from({ length: daysInMonthNum }, (_, i) => i + 1).map(day => (
                    <button key={day} onClick={() => {
                      const newDays = monthlyData.workedDays.includes(day) ? monthlyData.workedDays.filter(d => d !== day) : [...monthlyData.workedDays, day];
                      saveMonthly({...monthlyData, workedDays: newDays, manualNbJours: ""});
                    }} className={`flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all ${monthlyData.workedDays.includes(day) ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-500/20' : 'bg-white border-slate-100 text-slate-300 hover:border-blue-200'}`}>
                      <span className="text-[11px] font-black font-arial">{day}</span>
                      {monthlyData.workedDays.includes(day) ? <CheckSquare size={14} className="mt-1.5"/> : <Square size={14} className="mt-1.5 opacity-20"/>}
                    </button>
                  ))}
                </div>

                <div className="mt-8 flex flex-col lg:flex-row items-center justify-between p-6 bg-slate-900 rounded-[2.5rem] text-white gap-6">
                  <div className="flex items-center gap-8">
                    <div className="text-center px-6 border-r border-slate-700">
                      <p className="text-[10px] text-slate-500 font-black uppercase mb-1">Total Jours</p>
                      <p className="text-3xl font-black text-blue-400 font-arial">{nbJoursEffectifs}</p>
                    </div>
                    <div className="text-left px-6 border-r border-slate-700">
                      <p className="text-[10px] text-slate-500 font-black uppercase mb-1">Net à Ordonnancer</p>
                      <p className="text-3xl font-black font-arial">{totalNet} <span className="text-xs text-slate-500 font-bold uppercase">DH</span></p>
                    </div>
                  </div>
                  <button onClick={() => window.print()} className="bg-blue-600 text-white px-10 py-4 rounded-2xl flex items-center gap-3 font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-xl"><Printer size={20}/> Imprimer Dossier</button>
                </div>
              </div>
            </div>

            {/* RENDU PAPIER */}
            {current && (
              <div className="bg-white p-0 shadow-2xl print:shadow-none print:p-0 font-serif text-black leading-tight print-page">
                {/* DOCUMENT PAGE CONTAINER */}
                <div className="w-[21cm] min-h-[29.7cm] mx-auto p-[1.5cm] bg-white flex flex-col text-left">
                  
                  {activeTab === 'decision' && (
                    <div className="text-[13px] leading-relaxed">
                      <div className="flex flex-col mb-10 font-bold uppercase text-[12px] space-y-1 text-black">
                        <p>ROYAUME DU MAROC</p><p>MINISTERE DE L’INTERIEUR</p><p>PROVINCE DE NADOR</p>
                        <p>CERCLE DE LOUTA</p><p>CAIDAT HASSI BERKANE</p><p>Commune de Hassi Berkane</p>
                      </div>
                      <h2 className="text-center text-4xl font-black underline mb-12 uppercase tracking-tighter uppercase">DECISION</h2>
                      <p className="font-bold mb-8 text-[16px] text-black">Le président de la commune de HASSI BERKANE .</p>
                      <div className="space-y-1 mb-10 text-justify italic text-[13px] leading-relaxed">
                        <p>- Vu le dahir N°1.58.008 du 4Chaoual 1377 ( 24 Février 1958) portant statut Général de la fonction publique.</p>
                        <p>- Vu le dahir N°1.15.85 du Ramadan 1436 (07-07-2015) Portant l’Exécution de La loi n° 14.113 Relative à l’organisation des collectivités territoriales.</p>
                        <p>- Vu le décret N° 451-17-2 du 4 Rabia 1er 1439 (23Novembre 2017) relatif à la Comptabilité publique des communes et des établissements de coopération entre les communes.</p>
                        <p>- Vu la lettre d’engagement portant l’emploi d’un {gradeText} occasionnel N° :<span className="font-arial">{monthlyData.numActe}</span> .</p>
                        <p>- Vu les crédits ouverts à l’article <span className="font-arial">{current.codeBudget}</span> au titre de l’exercice <span className="font-arial">{selectedYear}</span>.</p>
                      </div>
                      <h3 className="text-center text-2xl font-black underline mb-10 uppercase tracking-widest">DECIDE</h3>
                      <div className="space-y-12 text-justify leading-[1.8] text-[15px]">
                        <p><strong>Article Premier :</strong> A compter du : <span className="font-arial">01</span> {MOIS_FR[selectedMonth]} <span className="font-arial">{selectedYear}</span>: <strong>{current.nom} {current.prenom}</strong>; {current.emploi} ; affecté à la commune de HASSI BERKANE ayant comme fonction <strong>{current.fonction}</strong>.</p>
                        <p><strong>Article Deuxième :</strong> Le salaire journalier de l’intéressé s’élève à :<br/>
                           <span className="text-xl font-bold italic border-b-2 border-black inline-block mt-3 px-2 font-arial">
                             {nbJoursEffectifs}j X {dailyRate.toFixed(2)}DHS = {totalBrut}DHS {current.rcarEnabled ? ` - ${rcarAmount} (RCAR) = ${totalNet}DHS` : ""}
                           </span> , est versé à son compte Albarid Bank N°: <strong className="font-arial">{current.rib}</strong> .</p>
                        <p><strong>Article Troisième :</strong> Le percepteur de Zaio est chargé de ce qui concerne l’application de la présente décision.</p>
                      </div>
                      <div className="mt-auto pt-10 text-right pr-20">
                        <p className="font-bold text-sm uppercase text-black">Hassi Berkane Le: <span className="font-arial">{new Date(monthlyData.dateFin).toLocaleDateString('fr-FR').replace(/\//g, '-')}</span></p>
                        <div className="mt-2 text-center inline-block min-w-[200px]">
                          <p className="font-black underline uppercase text-[15px] mb-1">Le président</p>
                          <div className="h-24"></div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'engagement' && (
                    <div className="text-[15px] leading-relaxed flex flex-col h-full text-black">
                      <div className="flex justify-between mb-20 text-[12px] text-left uppercase font-bold text-black">
                        <div className="space-y-0.5 text-black">
                          <p>ROYAUME DU MAROC</p><p>MINISTERE DE L’INTERIEUR</p><p>PROVINCE DE NADOR</p>
                          <p>CERCLE DE LOUTA</p><p>CAIDAT HASSI BERKANE</p><p>C .DE HASSI BERKANE</p>
                          <p className="pt-6 font-black text-sm tracking-tight">N° : <span className="font-arial">{monthlyData.numActe}</span>/{selectedYear}/S.P</p>
                        </div>
                      </div>
                      <h2 className="text-center text-3xl font-black underline mb-16 uppercase tracking-tighter">Lettre D’engagement</h2>
                      <div className="text-center mb-16 space-y-2">
                        <p className="font-bold">Le président de la commune de Hassi Berkane</p>
                        <p className="font-black text-lg uppercase">A</p>
                        <p className="text-xl font-black underline decoration-1 underline-offset-4 italic tracking-tight uppercase">({prefix} : {current.nom} {current.prenom})</p>
                      </div>
                      <div className="space-y-16 text-justify leading-[1.8] text-[15px]">
                        <p className="indent-20 text-justify">J’ai l’honneur de vous faire connaitre que vous êtes employé à la commune de HASSI BERKANE, en qualité d'<strong>{gradeText}</strong>.</p>
                        <p className="indent-20 text-justify leading-relaxed">En conséquence vous êtes à compter du : <strong className="font-arial">{new Date(monthlyData.datePrise).toLocaleDateString('fr-FR')}</strong>, occupé un emploi de la main d’œuvre rétribué sur les crédits du rubrique budgétaire : <strong className="font-arial">{current.codeBudget}</strong>, vous percevez à ce titre un salaire mensuel. Vous aurez droit en outre le cas échéant aux allocations familiales servies aux agents de votre catégorie.</p>
                        <p className="indent-20 font-bold uppercase tracking-tight">Veuillez agréer, {salutation}, l’assurance de ma considération Distinguée.</p>
                      </div>
                      
                      <div className="mt-auto pt-16 grid grid-cols-2 items-start">
                          <div className="text-left space-y-2">
                              <p className="font-bold text-[14px]">Date de prise de services : <span className="font-arial">{new Date(monthlyData.datePrise).toLocaleDateString('fr-FR')}</span></p>
                              <div className="h-10"></div>
                              <p className="font-bold text-[14px] italic ml-10">Lu et accepté</p>
                          </div>
                          <div className="text-right pr-12">
                              <p className="font-bold text-[14px]">Hassi Berkane Le : <span className="font-arial">{new Date(monthlyData.dateEng).toLocaleDateString('fr-FR')}</span></p>
                              <div className="mt-2 text-center inline-block min-w-[200px]">
                                  <p className="font-black underline uppercase text-[15px] mb-1">Le président</p>
                                  <div className="border-b border-black w-24 mx-auto pt-4 opacity-50"></div>
                                  <div className="h-32"></div>
                              </div>
                          </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'liquidation' && (
                    <div className="text-[12px] leading-tight flex flex-col h-full text-black">
                      <div className="flex justify-between mb-10 uppercase font-black text-[11px] text-left text-black">
                        <div className="space-y-0.5 text-black">
                          <p>ROUYAUME DU MAROC</p><p>MINISTERE DE L'INTERIEURE</p><p>PROVINCE DE NADOR</p>
                          <p>CERCLE DE LOUTA</p><p>CAIDAT HASSI BERKANE</p><p>C/T DE HASSI BERKANE</p>
                        </div>
                        <div className="text-right flex flex-col justify-center">
                          <h2 className="text-3xl font-black underline tracking-tighter mb-2 italic uppercase leading-none">Etat de Liquidation</h2>
                          <p className="text-[15px] font-black uppercase mt-1 tracking-widest">Exercice <span className="font-arial">{selectedYear}</span></p>
                        </div>
                      </div>
                      <table className="w-full border-collapse border-[2.5px] border-black mb-10 text-[13px] text-black">
                        <thead className="bg-slate-50 uppercase font-black text-center text-black">
                          <tr>
                            <th className="border-[2.5px] border-black p-5">Prénom</th>
                            <th className="border-[2.5px] border-black p-5">Nom</th>
                            <th className="border-[2.5px] border-black p-5">C.I.N.N°</th>
                            <th className="border-[2.5px] border-black p-5">Code Budgétaire</th>
                            <th className="border-[2.5px] border-black p-5">Emploi</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="text-center font-black">
                            <td className="border-[2.5px] border-black p-6 bg-white uppercase">{current.prenom}</td>
                            <td className="border-[2.5px] border-black p-6 bg-white uppercase">{current.nom}</td>
                            <td className="border-[2.5px] border-black p-6 bg-white font-arial">{current.cin}</td>
                            <td className="border-[2.5px] border-black p-6 font-arial text-blue-600 bg-white">{current.codeBudget}</td>
                            <td className="border-[2.5px] border-black p-6 italic bg-white">{current.emploi}</td>
                          </tr>
                        </tbody>
                      </table>
                      <table className="w-full border-collapse border-[2.5px] border-black mb-16 text-[13px] text-black">
                        <thead>
                          <tr className="bg-slate-50 uppercase font-black text-center text-[11px] text-black">
                            <th className="border-[2.5px] border-black p-4 text-black">Nature des éléments</th>
                            <th className="border-[2.5px] border-black p-4 text-black">prix de la journée</th>
                            <th className="border-[2.5px] border-black p-4 text-black">Nombre des joures</th>
                            <th className="border-[2.5px] border-black p-4 text-black">Total</th>
                            <th className="border-[2.5px] border-black p-4 text-black">Période</th>
                          </tr>
                        </thead>
                        <tbody className="text-center font-black text-black">
                          <tr>
                            <td className="border-[2.5px] border-black p-8 text-left pl-10 bg-white italic font-bold">{current.emploi}</td>
                            <td className="border-[2.5px] border-black p-8 font-mono bg-white font-arial">{dailyRate.toFixed(2)}</td>
                            <td className="border-[2.5px] border-black p-8 bg-white font-arial">{nbJoursEffectifs}</td>
                            <td className="border-[2.5px] border-black p-8 font-mono bg-white font-arial">{totalBrut}</td>
                            <td className="border-[2.5px] border-black p-8 text-[11px] leading-[2] uppercase bg-slate-50 font-black font-arial" rowSpan="3">
                              Du:{new Date(monthlyData.datePrise).toLocaleDateString('fr-FR')}<br/>
                              au:{new Date(monthlyData.dateFin).toLocaleDateString('fr-FR')}
                            </td>
                          </tr>
                          <tr>
                            <td className="border-[2.5px] border-black p-8 text-left pl-10 bg-white">Charge de famille</td>
                            <td className="border-[2.5px] border-black p-8 font-mono bg-white font-arial">0.00</td>
                            <td className="border-[2.5px] border-black p-8 bg-white font-arial">0</td>
                            <td className="border-[2.5px] border-black p-8 font-mono bg-white font-arial">0.00</td>
                          </tr>
                          <tr className="bg-slate-50">
                            <td colSpan="3" className="border-[2.5px] border-black p-6 text-right pr-10 font-black uppercase text-lg italic text-black">Total Brute</td>
                            <td className="border-[2.5px] border-black p-6 font-black text-[28px] underline bg-white font-arial">{totalBrut}</td>
                          </tr>
                          <tr>
                            <td colSpan="3" className="border-[2.5px] border-black p-8 text-left pl-10 font-black uppercase tracking-widest bg-white text-black">R.C.A.R (6%)</td>
                            <td className="border-[2.5px] border-black p-8 font-black text-xl bg-white text-red-600 font-arial">-{rcarAmount}</td>
                            <td className="border-[2.5px] border-black p-8 bg-white"></td>
                          </tr>
                          <tr className="bg-gray-100">
                            <td colSpan="3" className="border-[2.5px] border-black p-10 text-right pr-12 text-2xl font-black tracking-[0.2em] uppercase text-black">Net à Ordonnancer</td>
                            <td className="border-[2.5px] border-black p-10 text-3xl font-black underline bg-white font-arial leading-none">{totalNet}</td>
                            <td className="border-[2.5px] border-black p-10 bg-white"></td>
                          </tr>
                        </tbody>
                      </table>
                      <div className="mt-auto flex flex-col items-end pr-10 text-right text-black">
                        <p className="mb-4 font-black text-[12px] uppercase">HASSI BERKANE Le: <span className="font-arial">{new Date(monthlyData.dateFin).toLocaleDateString('fr-FR').replace(/\//g, '-')}</span></p>
                        <div className="text-center min-w-[280px] mr-10 text-black">
                          <p className="font-black underline uppercase text-[16px] tracking-widest">Leprésident</p>
                          <div className="border-b border-black w-24 mx-auto pt-6 opacity-30"></div>
                          <div className="h-40"></div>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700;800&display=swap');
        
        .font-arial {
          font-family: Arial, Helvetica, sans-serif !important;
        }

        .print-page {
          width: 21cm;
          height: 29.7cm;
          margin: 0 auto;
          box-shadow: none;
        }

        @media print {
          aside, button, select, input, .print\\:hidden, header, .bg-slate-900, .bg-blue-50\\/30 { display: none !important; }
          main { padding: 0 !important; margin: 0 !important; background: white !important; height: auto !important; overflow: visible !important; }
          body { background: white !important; font-family: "Times New Roman", Times, serif !important; font-size: 14pt !important; color: black !important; }
          .max-w-6xl, .max-w-5xl { max-width: 100% !important; width: 100% !important; }
          .print-page { margin: 0 !important; border: none !important; width: 100% !important; }
          table { border: 2.5px solid black !important; border-collapse: collapse !important; width: 100% !important; }
          th, td { border: 2.5px solid black !important; padding: 12px !important; color: black !important; }
          .bg-slate-50, .bg-slate-100, .bg-gray-100, .bg-white { background: white !important; }
          .bg-black { background: black !important; color: white !important; -webkit-print-color-adjust: exact; }
          .text-blue-600 { color: black !important; }
          .font-arial { font-family: Arial, sans-serif !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color: black !important; }
        }

        ::-webkit-scrollbar { width: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default App;