'use client'

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';

export default function Home() {
  // --- 1. STATE VARIABLES ---
  const [task, setTask] = useState('');
  const [todos, setTodos] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Auth States
  const [authView, setAuthView] = useState<'login' | 'signup' | 'forgot' | 'update_password'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // --- 2. AUTH & PWA LOGIC ---
  useEffect(() => {
    const checkUser = async () => {
      // 1. HARD CHECK: Look at the URL for recovery tokens
      const isRecovery = window.location.hash.includes('type=recovery') || 
                         window.location.href.includes('type=recovery');
      
      if (isRecovery) {
        setAuthView('update_password');
        return; 
      }

      const { data } = await supabase.auth.getUser();
      if (data.user) {
        setUser(data.user);
      }
    };

    checkUser();

    // 2. LISTEN: For events while the app is already open
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setAuthView('update_password');
      } else if (event === "SIGNED_IN" && session) {
        setUser(session.user);
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setAuthView('login');
      }
    });

    // 3. PWA SERVICE WORKER REGISTRATION
    // This allows the "Install" prompt to appear on your phone
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(
          (registration) => console.log('SW registered: ', registration.scope),
          (err) => console.log('SW registration failed: ', err)
        );
      });
    }

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const fetchTodos = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('todos')
      .select('*')
      .gte('created_at', `${selectedDate}T00:00:00.000Z`)
      .lte('created_at', `${selectedDate}T23:59:59.999Z`)
      .order('created_at', { ascending: false });

    if (error) console.error(error);
    else setTodos(data || []);
  };

  useEffect(() => {
    if (user) fetchTodos();
  }, [user, selectedDate]);

  // --- 3. ACTIONS ---
  const addTask = async () => {
    if (!task || !user) return;
    const { error } = await supabase.from('todos').insert([{ 
      task, 
      user_id: user.id,
      created_at: `${selectedDate}T12:00:00.000Z`,
      is_complete: false
    }]);
    if (!error) { setTask(''); fetchTodos(); }
  };

  const toggleComplete = async (id: string, currentState: boolean) => {
    const { error } = await supabase
      .from('todos')
      .update({ is_complete: !currentState })
      .eq('id', id);
    if (!error) fetchTodos();
  };

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
  };

  const handleForgotPassword = async () => {
    if (!email) return alert("Please enter your email first.");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) alert(error.message);
    else alert("Check your email for the reset link!");
  };

  const handleUpdatePassword = async () => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) alert(error.message);
    else {
      alert("Password updated successfully!");
      setAuthView('login');
    }
  };

  // --- 4. PROGRESS CALCULATIONS ---
  const totalTasks = todos.length;
  const completedTasks = todos.filter(t => t.is_complete).length;
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // --- 5. LOGIN UI ---
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-[#F8F9FA]">
        <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-sm border border-slate-100">
          <h1 className="text-3xl font-extrabold mb-2 text-indigo-600 text-center">TaskFlow</h1>
          
          <AnimatePresence mode="wait">
            {authView === 'forgot' ? (
              <motion.div key="forgot" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <p className="text-slate-500 mb-8 text-center">Send a reset link to your email</p>
                <input type="email" placeholder="Email" className="w-full p-4 mb-4 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={email} onChange={(e) => setEmail(e.target.value)} />
                <button onClick={handleForgotPassword} className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold mb-4">Send Reset Link</button>
                <button onClick={() => setAuthView('login')} className="w-full text-sm text-slate-400 font-medium text-center block">Back to Login</button>
              </motion.div>
            ) 
            : authView === 'update_password' ? (
              <motion.div key="update" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <p className="text-slate-500 mb-8 text-center">Enter your new password</p>
                <input type="password" placeholder="New Password" className="w-full p-4 mb-4 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <button onClick={handleUpdatePassword} className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold mb-4">Update Password</button>
              </motion.div>
            )
            : (
              <motion.div key="auth" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <p className="text-slate-500 mb-8 text-center">{authView === 'signup' ? 'Create account' : 'Welcome back'}</p>
                <input type="email" placeholder="Email" className="w-full p-4 mb-3 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={email} onChange={(e) => setEmail(e.target.value)} />
                <input type="password" placeholder="Password" className="w-full p-4 mb-2 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={password} onChange={(e) => setPassword(e.target.value)} />
                
                {authView === 'login' && (
                  <button onClick={() => setAuthView('forgot')} className="text-xs text-indigo-500 mb-4 block ml-auto hover:underline">Forgot Password?</button>
                )}

                <button 
                  onClick={async () => {
                    const { data, error } = authView === 'signup' 
                      ? await supabase.auth.signUp({ email, password })
                      : await supabase.auth.signInWithPassword({ email, password });
                    if (error) alert(error.message);
                    else if (authView === 'login') setUser(data.user);
                    else alert("Check your email to confirm signup!");
                  }}
                  className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all mb-4"
                >
                  {authView === 'signup' ? 'Sign Up' : 'Sign In'}
                </button>

                <button onClick={handleGoogleLogin} className="w-full bg-white border border-slate-200 text-slate-600 py-3 rounded-2xl font-semibold flex items-center justify-center gap-2 mb-4 hover:bg-slate-50 transition-all">
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" width="18" alt="Google"/>
                  Continue with Google
                </button>

                <button onClick={() => setAuthView(authView === 'login' ? 'signup' : 'login')} className="w-full mt-4 text-sm text-slate-400 font-medium text-center block">
                  {authView === 'login' ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  // --- 6. MAIN APP UI ---
  return (
    <main className="min-h-screen bg-[#F8F9FA] text-slate-900">
      <div className="max-w-xl mx-auto p-6 pb-20">
        <header className="flex justify-between items-center mt-8 mb-6">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-800">Today</h1>
            <input 
              type="date" value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-sm font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full mt-1 outline-none border-none cursor-pointer"
            />
          </div>
          <button onClick={() => { supabase.auth.signOut(); setUser(null); }} className="text-slate-400 hover:text-red-500 transition-colors">
            Logout
          </button>
        </header>

        {/* PROGRESS BAR SECTION */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm mb-8">
          <div className="flex justify-between items-end mb-2">
            <span className="text-sm font-bold text-slate-500">Progress</span>
            <span className="text-sm font-bold text-indigo-600">{progress}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-indigo-600 transition-all duration-700 ease-in-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-2 font-medium tracking-wide uppercase">
            {completedTasks} of {totalTasks} tasks finished
          </p>
        </div>

        <div className="relative mb-10">
          <input 
            type="text" value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder="Add a new task..." 
            className="w-full p-5 pr-20 bg-white rounded-2xl shadow-sm border border-slate-100 text-lg outline-none focus:ring-2 focus:ring-indigo-500 text-black placeholder:text-slate-300"
          />
          <button onClick={addTask} className="absolute right-3 top-3 bottom-3 bg-indigo-600 text-white px-6 rounded-xl font-bold text-sm hover:bg-indigo-700 shadow-md transition-all">
            Add
          </button>
        </div>

        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {todos.length > 0 ? (
              todos.map((todo) => (
                <motion.div
                  key={todo.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                  layout
                  className="bg-white p-5 rounded-2xl shadow-sm border border-slate-50 flex items-center justify-between hover:border-indigo-100 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <input 
                      type="checkbox" 
                      checked={todo.is_complete} 
                      onChange={() => toggleComplete(todo.id, todo.is_complete)}
                      className="w-5 h-5 accent-indigo-600 cursor-pointer rounded-lg"
                    />
                    <motion.span 
                      animate={{ color: todo.is_complete ? "#CBD5E1" : "#334155" }}
                      className={`text-lg font-medium ${todo.is_complete ? 'line-through' : ''}`}
                    >
                      {todo.task}
                    </motion.span>
                  </div>

                  <button 
                    onClick={async () => {
                      const { error } = await supabase.from('todos').delete().eq('id', todo.id);
                      if (!error) fetchTodos();
                    }}
                    className="text-slate-300 hover:text-red-500 p-2 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 6h18"></path>
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                    </svg>
                  </button>
                </motion.div>
              ))
            ) : (
              /* ANIMATED EMPTY STATE */
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                  </svg>
                </div>
                <p className="text-slate-400 font-medium">All caught up!</p>
                <p className="text-slate-300 text-sm">Add a task to get started.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
// 'use client'

// import { useState, useEffect } from 'react';
// import { supabase } from '../lib/supabase';
// import { motion, AnimatePresence } from 'framer-motion';

// export default function Home() {
//   // --- 1. STATE VARIABLES ---
//   const [task, setTask] = useState('');
//   const [todos, setTodos] = useState<any[]>([]);
//   const [user, setUser] = useState<any>(null);
//   const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  
//   // Auth States
//   const [authView, setAuthView] = useState<'login' | 'signup' | 'forgot' | 'update_password'>('login');
//   const [email, setEmail] = useState('');
//   const [password, setPassword] = useState('');
//   const [newPassword, setNewPassword] = useState('');

//   // --- 2. AUTH & PWA REGISTRATION ---
//   useEffect(() => {
//     // A. Check for Password Reset Link
//     if (window.location.hash.includes('type=recovery') || window.location.href.includes('type=recovery')) {
//       setAuthView('update_password');
//     }

//     // B. Check Current User
//     const checkUser = async () => {
//       const { data } = await supabase.auth.getUser();
//       if (data.user) setUser(data.user);
//     };
//     checkUser();

//     // C. Listen for Auth Changes
//     const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
//       if (event === "PASSWORD_RECOVERY") setAuthView('update_password');
//       else if (event === "SIGNED_IN" && session) setUser(session.user);
//       else if (event === "SIGNED_OUT") { setUser(null); setAuthView('login'); }
//     });

//     // D. PWA SERVICE WORKER REGISTRATION (Added here)
//     if ('serviceWorker' in navigator) {
//       window.addEventListener('load', () => {
//         navigator.serviceWorker.register('/sw.js').then(
//           (reg) => console.log('SW registered'),
//           (err) => console.log('SW failed', err)
//         );
//       });
//     }

//     return () => authListener.subscription.unsubscribe();
//   }, []);

//   // --- 3. DATA FETCHING ---
//   const fetchTodos = async () => {
//     if (!user) return;
//     const { data } = await supabase
//       .from('todos')
//       .select('*')
//       .gte('created_at', `${selectedDate}T00:00:00.000Z`)
//       .lte('created_at', `${selectedDate}T23:59:59.999Z`)
//       .order('created_at', { ascending: false });
//     setTodos(data || []);
//   };

//   useEffect(() => { if (user) fetchTodos(); }, [user, selectedDate]);

//   // --- 4. ACTIONS ---
//   const addTask = async () => {
//     if (!task || !user) return;
//     const { error } = await supabase.from('todos').insert([{ 
//       task, user_id: user.id, is_complete: false, created_at: `${selectedDate}T12:00:00.000Z` 
//     }]);
//     if (!error) { setTask(''); fetchTodos(); }
//   };

//   const toggleComplete = async (id: string, currentState: boolean) => {
//     const { error } = await supabase.from('todos').update({ is_complete: !currentState }).eq('id', id);
//     if (!error) fetchTodos();
//   };

//   const handleGoogleLogin = async () => {
//     await supabase.auth.signInWithOAuth({
//       provider: 'google',
//       options: { redirectTo: window.location.origin }
//     });
//   };

//   const handleForgotPassword = async () => {
//     if (!email) return alert("Enter email first.");
//     const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
//     if (error) alert(error.message);
//     else alert("Reset link sent!");
//   };

//   const progress = todos.length > 0 ? Math.round((todos.filter(t => t.is_complete).length / todos.length) * 100) : 0;

//   // --- 5. LOGIN UI ---
//   if (!user) {
//     return (
//       <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-[#F8F9FA]">
//         <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-sm border border-slate-100">
//           <h1 className="text-3xl font-extrabold mb-4 text-indigo-600 text-center">TaskFlow</h1>
//           <AnimatePresence mode="wait">
//             {authView === 'forgot' ? (
//               <motion.div key="forgot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
//                 <input type="email" placeholder="Email" className="w-full p-4 mb-4 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={email} onChange={(e) => setEmail(e.target.value)} />
//                 <button onClick={handleForgotPassword} className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold mb-4">Send Reset Link</button>
//                 <button onClick={() => setAuthView('login')} className="w-full text-sm text-slate-400">Back</button>
//               </motion.div>
//             ) : authView === 'update_password' ? (
//               <motion.div key="update" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
//                 <input type="password" placeholder="New Password" className="w-full p-4 mb-4 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
//                 <button onClick={async () => {
//                   const { error } = await supabase.auth.updateUser({ password: newPassword });
//                   if (!error) { alert("Updated!"); setAuthView('login'); }
//                 }} className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold">Update</button>
//               </motion.div>
//             ) : (
//               <motion.div key="main" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
//                 <input type="email" placeholder="Email" className="w-full p-4 mb-3 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={email} onChange={(e) => setEmail(e.target.value)} />
//                 <input type="password" placeholder="Password" className="w-full p-4 mb-2 bg-slate-50 rounded-xl outline-none text-black border border-slate-200" value={password} onChange={(e) => setPassword(e.target.value)} />
//                 <button onClick={() => setAuthView('forgot')} className="text-xs text-indigo-500 mb-4 block ml-auto">Forgot Password?</button>
//                 <button onClick={async () => {
//                   const { data, error } = authView === 'signup' ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
//                   if (!error && authView === 'login') setUser(data.user);
//                 }} className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold mb-4">{authView === 'signup' ? 'Sign Up' : 'Sign In'}</button>
//                 <button onClick={handleGoogleLogin} className="w-full bg-white border border-slate-200 text-slate-600 py-3 rounded-2xl font-semibold flex items-center justify-center gap-2 mb-4">
//                   <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" width="18" alt="Google"/> Continue
//                 </button>
//                 <button onClick={() => setAuthView(authView === 'login' ? 'signup' : 'login')} className="w-full text-sm text-slate-400 text-center">{authView === 'login' ? "Create account" : "Sign In"}</button>
//               </motion.div>
//             )}
//           </AnimatePresence>
//         </div>
//       </div>
//     );
//   }

//   // --- 6. MAIN APP UI ---
//   return (
//     <main className="min-h-screen bg-[#F8F9FA] text-slate-900 p-6">
//       <div className="max-w-xl mx-auto pb-20">
//         <header className="flex justify-between items-center mt-8 mb-6">
//           <div><h1 className="text-3xl font-black">Today</h1><input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="text-sm font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full mt-1 outline-none border-none" /></div>
//           <button onClick={() => { supabase.auth.signOut(); setUser(null); }} className="text-slate-400">Logout</button>
//         </header>
//         <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm mb-8">
//           <div className="flex justify-between mb-2"><span className="text-sm font-bold text-slate-500">Progress</span><span className="text-sm font-bold text-indigo-600">{progress}%</span></div>
//           <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-indigo-600 transition-all duration-700" style={{ width: `${progress}%` }} /></div>
//         </div>
//         <div className="relative mb-10">
//           <input type="text" value={task} onChange={(e) => setTask(e.target.value)} placeholder="Add a task..." className="w-full p-5 pr-20 bg-white rounded-2xl shadow-sm border border-slate-100 text-lg outline-none focus:ring-2 focus:ring-indigo-500 text-black" />
//           <button onClick={addTask} className="absolute right-3 top-3 bottom-3 bg-indigo-600 text-white px-6 rounded-xl font-bold">Add</button>
//         </div>
//         <div className="space-y-4">
//           <AnimatePresence mode="popLayout">
//             {todos.length > 0 ? todos.map((todo) => (
//               <motion.div key={todo.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} layout className="bg-white p-5 rounded-2xl shadow-sm border border-slate-50 flex items-center justify-between">
//                 <div className="flex items-center gap-4">
//                   <input type="checkbox" checked={todo.is_complete} onChange={() => toggleComplete(todo.id, todo.is_complete)} className="w-5 h-5 accent-indigo-600 cursor-pointer" />
//                   <motion.span animate={{ color: todo.is_complete ? "#CBD5E1" : "#334155" }} className={`text-lg font-medium ${todo.is_complete ? 'line-through' : ''}`}>{todo.task}</motion.span>
//                 </div>
//                 <button onClick={async () => { await supabase.from('todos').delete().eq('id', todo.id); fetchTodos(); }} className="text-slate-300 hover:text-red-500">🗑️</button>
//               </motion.div>
//             )) : <p className="text-center py-20 opacity-20 font-bold text-lg">All caught up!</p>}
//           </AnimatePresence>
//         </div>
//       </div>
//     </main>
//   );
// }