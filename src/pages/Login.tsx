import { useState, type FormEvent } from 'react'
import { GraduationCap } from 'lucide-react'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { Button, Card } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const r = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (r.error) setMsg(r.error.message)
    else if (mode === 'signup' && !r.data.session) setMsg('Conta criada. Confirma o email (ou desativa a confirmação no Supabase) e entra.')
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-indigo-600 p-2 text-white"><GraduationCap size={22} /></div>
          <div>
            <div className="font-semibold">M23 Matemática</div>
            <div className="text-xs text-slate-500">Economia · Universidade do Algarve</div>
          </div>
        </div>
        {!supabaseConfigured ? (
          <p className="text-sm text-rose-600">Supabase não configurado. Cria o ficheiro <code>.env</code> a partir de <code>.env.example</code> e reinicia o servidor.</p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" type="password" placeholder="Palavra-passe (mín. 6)" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
            {msg && <p className="text-sm text-amber-700">{msg}</p>}
            <Button className="w-full" disabled={busy}>{mode === 'login' ? 'Entrar' : 'Criar conta'}</Button>
            <button type="button" className="w-full text-xs text-slate-500 hover:underline" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
              {mode === 'login' ? 'Primeira vez? Criar conta' : 'Já tenho conta'}
            </button>
          </form>
        )}
      </Card>
    </div>
  )
}
