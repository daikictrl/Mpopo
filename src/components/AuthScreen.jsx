import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import SparteLogo from './SparteLogo';
import { Mail, Lock, User, Loader2, AlertCircle } from 'lucide-react';

export default function AuthScreen() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    if (isSignUp) {
      if (password !== confirmPassword) {
        setErrorMsg("Les mots de passe ne correspondent pas.");
        setLoading(false);
        return;
      }
      if (!fullName.trim()) {
        setErrorMsg("Veuillez saisir votre nom complet.");
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          }
        }
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setSuccessMsg("Inscription réussie ! Veuillez vérifier vos e-mails ou vous connecter.");
        // Clear fields
        setFullName('');
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setIsSignUp(false);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        setErrorMsg(error.message === 'Invalid login credentials' ? 'Identifiants invalides.' : error.message);
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-radial-gradient p-4 select-none">
      <div className="w-full max-w-md glass-card !p-8 flex flex-col items-center">
        {/* Logo Header */}
        <div className="mb-8 w-full max-w-[200px]">
          <SparteLogo className="w-full" />
        </div>

        <h2 className="text-xl font-bold text-white mb-2 text-center">
          {isSignUp ? "Créer un compte" : "Connexion"}
        </h2>
        <p className="text-xs text-slate-400 mb-6 text-center">
          {isSignUp ? "Inscrivez-vous pour configurer et suivre vos bassins" : "Connectez-vous au panneau de contrôle Aqua Monitor"}
        </p>

        {errorMsg && (
          <div className="w-full mb-4 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="w-full mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-lg flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          {isSignUp && (
            <div>
              <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide block mb-1">
                Nom complet
              </label>
              <div className="relative">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  required
                  placeholder="Jean Dupont"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="form-input !pl-10"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide block mb-1">
              Adresse e-mail
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="email"
                required
                placeholder="nom@exemple.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-input !pl-10"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide block mb-1">
              Mot de passe
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="form-input !pl-10"
              />
            </div>
          </div>

          {isSignUp && (
            <div>
              <label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide block mb-1">
                Confirmer le mot de passe
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="form-input !pl-10"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full mt-4 flex items-center justify-center gap-2 py-2"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              isSignUp ? "S'inscrire" : "Se connecter"
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-white/[0.06] pt-4 w-full text-center">
          <button
            onClick={() => {
              setIsSignUp(!isSignUp);
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold transition"
          >
            {isSignUp ? "Déjà un compte ? Se connecter" : "Pas de compte ? Créer un compte"}
          </button>
        </div>
      </div>
    </div>
  );
}
