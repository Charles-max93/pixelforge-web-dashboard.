import React, { useEffect, useMemo, useState } from 'react';
import { supabase, hasSupabase } from './supabase';
import {
  LayoutDashboard, Users, MessageSquare, ShieldCheck, Settings,
  Search, Plus, Download, LogOut, Globe, MapPin, Phone,
  ExternalLink, Trash2, Menu, X, Sparkles, CheckCircle2,
  AlertTriangle, Copy, RefreshCw
} from 'lucide-react';

const emptyLead = {
  business_name: '',
  town: '',
  province: '',
  industry: '',
  phone: '',
  website: '',
  website_status: 'Not checked',
  source_url: '',
  reason: '',
  status: 'New',
  consent_status: 'Not recorded',
  notes: ''
};

const nav = [
  ['Overview', LayoutDashboard],
  ['Leads', Users],
  ['Messages', MessageSquare],
  ['Consent', ShieldCheck],
  ['Settings', Settings]
];

function fmtDate(d) {
  return d
    ? new Date(d).toLocaleDateString('en-ZA', {
        day: '2-digit', month: 'short', year: 'numeric'
      })
    : '—';
}

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authNote, setAuthNote] = useState('');
  const [leads, setLeads] = useState([]);
  const [page, setPage] = useState('Overview');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyLead);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [selected, setSelected] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [consent, setConsent] = useState({
    leadId: '',
    method: 'Website checkbox',
    wording: '',
    date: new Date().toISOString().slice(0, 10)
  });

  useEffect(() => {
    if (!hasSupabase) return;

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setToast(error.message);
      setSession(data?.session || null);
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession);
      });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadLeads();
    else setLeads([]);
  }, [session]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  async function signIn(e) {
    e.preventDefault();

    if (!hasSupabase) {
      setAuthNote('Supabase is not configured. Check src/supabase.js.');
      return;
    }

    setAuthBusy(true);
    setAuthNote('');

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin
      }
    });

    setAuthNote(
      error
        ? error.message
        : 'Login link sent. Check your email.'
    );

    setAuthBusy(false);
  }

  async function loadLeads() {
    if (!session) return;

    setBusy(true);

    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setToast('Could not load leads: ' + error.message);
    } else {
      setLeads(data || []);
    }

    setBusy(false);
  }

  function openNew() {
    setEditing(null);
    setForm(emptyLead);
    setShowForm(true);
  }

  function openEdit(lead) {
    setEditing(lead.id);
    setForm({ ...emptyLead, ...lead });
    setShowForm(true);
  }

  async function saveLead(e) {
    e.preventDefault();

    if (!session) {
      setToast('Please sign in first.');
      return;
    }

    setBusy(true);

    let result;

    if (editing) {
      result = await supabase
        .from('leads')
        .update(form)
        .eq('id', editing);
    } else {
      result = await supabase
        .from('leads')
        .insert({
          ...form,
          owner_id: session.user.id
        });
    }

    setBusy(false);

    if (result.error) {
      setToast('Save failed: ' + result.error.message);
      return;
    }

    setShowForm(false);
    setToast('Lead saved successfully.');
    await loadLeads();
  }

  async function deleteLead(id) {
    if (!confirm('Delete this lead?')) return;

    const { error } = await supabase
      .from('leads')
      .delete()
      .eq('id', id);

    if (error) {
      setToast(error.message);
      return;
    }

    setSelected(null);
    setToast('Lead deleted.');
    await loadLeads();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
  }

  async function saveConsent(e) {
    e.preventDefault();

    if (!consent.leadId || !consent.wording.trim()) {
      setToast('Select a lead and enter the permission wording.');
      return;
    }

    const row = {
      owner_id: session.user.id,
      lead_id: consent.leadId,
      method: consent.method,
      wording: consent.wording,
      consented_at: new Date(consent.date).toISOString(),
      status: 'Granted'
    };

    const { error } = await supabase
      .from('consents')
      .insert(row);

    if (error) {
      setToast(error.message);
      return;
    }

    const { error: updateError } = await supabase
      .from('leads')
      .update({ consent_status: 'Granted' })
      .eq('id', consent.leadId);

    if (updateError) {
      setToast(updateError.message);
      return;
    }

    setConsent({
      leadId: '',
      method: 'Website checkbox',
      wording: '',
      date: new Date().toISOString().slice(0, 10)
    });

    setToast('Consent record saved.');
    await loadLeads();
  }

  function exportCSV() {
    const cols = [
      'business_name', 'town', 'province', 'industry',
      'phone', 'website', 'website_status', 'source_url',
      'reason', 'status', 'consent_status', 'created_at', 'notes'
    ];

    const escapeCSV = value =>
      '"' + String(value ?? '').replaceAll('"', '""') + '"';

    const csv = [
      cols.join(','),
      ...leads.map(lead =>
        cols.map(col => escapeCSV(lead[col])).join(',')
      )
    ].join('\n');

    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv' })
    );
    link.download = 'pixelforge-leads.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const filtered = useMemo(() => {
    return leads.filter(lead => {
      const text = [
        lead.business_name,
        lead.town,
        lead.province,
        lead.industry,
        lead.phone
      ].join(' ').toLowerCase();

      return text.includes(query.toLowerCase()) &&
        (filter === 'All' || lead.status === filter);
    });
  }, [leads, query, filter]);

  const stats = {
    total: leads.length,
    qualified: leads.filter(l => l.status === 'Qualified').length,
    opted: leads.filter(l => l.consent_status === 'Granted').length,
    replies: leads.filter(l => l.status === 'Replied').length
  };

  const permitted = lead => lead.consent_status === 'Granted';

  const copy = value => {
    navigator.clipboard?.writeText(value);
    setToast('Copied to clipboard.');
  };

  if (!hasSupabase) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <h1>Supabase not configured</h1>
          <p className="muted">
            Check your Project URL and Publishable key in src/supabase.js.
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <div className="brand-mark">PF</div>
          <p className="eyebrow">PIXELFORGE WEB</p>
          <h1>Welcome back.</h1>
          <p className="muted">
            Sign in to access your private prospecting dashboard.
          </p>

          <form onSubmit={signIn}>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
            <button className="primary full" disabled={authBusy}>
              {authBusy ? 'Sending…' : 'Email me a login link'}
            </button>
          </form>

          {authNote && <p className="notice">{authNote}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">PF</div>
          <div><strong>PixelForge</strong><small>Automation</small></div>
          <button className="icon-btn mobile-close" onClick={() => setMobileNav(false)}>
            <X size={18}/>
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {nav.map(([name, Icon]) => (
            <button
              key={name}
              className={`nav-item ${page === name ? 'active' : ''}`}
              onClick={() => {
                setPage(name);
                setMobileNav(false);
              }}
            >
              <Icon size={18}/>
              <span>{name}</span>
              {name === 'Leads' && <b>{leads.length}</b>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-box">
            <span className="status-dot"/>
            <div><strong>Cloud database</strong><small>Signed in</small></div>
          </div>
          <button className="nav-item" onClick={signOut}>
            <LogOut size={17}/>Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)}>
            <Menu/>
          </button>
          <div><span className="crumb">Workspace /</span> <strong>{page}</strong></div>
          <div className="top-actions">
            <span className="live-pill"><i/> Synced</span>
            <button className="icon-btn" onClick={loadLeads} title="Refresh">
              <RefreshCw size={17}/>
            </button>
          </div>
        </header>

        <div className="content">
          {page === 'Overview' && <>
            <div className="page-heading">
              <div>
                <p className="eyebrow">YOUR SALES WORKSPACE</p>
                <h1>Good work starts here.</h1>
                <p className="muted">Your prospecting pipeline at a glance.</p>
              </div>
              <button className="primary" onClick={openNew}><Plus size={17}/> Add lead</button>
            </div>

            <div className="stat-grid">
              <Stat icon={Users} label="Total leads" value={stats.total} hint="Businesses in your pipeline"/>
              <Stat icon={CheckCircle2} label="Qualified" value={stats.qualified} hint="Marked as a good fit"/>
              <Stat icon={ShieldCheck} label="Opted-in contacts" value={stats.opted} hint="Permission recorded"/>
              <Stat icon={MessageSquare} label="Replies" value={stats.replies} hint="Conversations marked replied"/>
            </div>

            <section className="panel">
              <div className="panel-head">
                <div><h2>Recent prospects</h2><p className="muted">Latest businesses added to your pipeline.</p></div>
                <button className="text-btn" onClick={() => setPage('Leads')}>View all <ExternalLink size={14}/></button>
              </div>
              <LeadTable leads={leads.slice(0, 5)} onOpen={setSelected} onEdit={openEdit}/>
            </section>

            <div className="notice-card">
              <div className="notice-icon"><Sparkles size={20}/></div>
              <div><strong>Daily target: 50 prospects</strong><p>Lead records are stored in your Supabase database. Automated discovery is not connected yet.</p></div>
            </div>
          </>}

          {page === 'Leads' && <>
            <div className="page-heading">
              <div><p className="eyebrow">PROSPECT DATABASE</p><h1>Your leads</h1><p className="muted">Research, qualify and manage every business.</p></div>
              <button className="primary" onClick={openNew}><Plus size={17}/> Add lead</button>
            </div>

            <div className="toolbar">
              <div className="searchbox">
                <Search size={17}/>
                <input placeholder="Search business, town, industry…" value={query} onChange={e => setQuery(e.target.value)}/>
              </div>
              <select value={filter} onChange={e => setFilter(e.target.value)}>
                <option>All</option>
                {['New', 'Research needed', 'Qualified', 'Contacted', 'Replied', 'Not interested'].map(x => <option key={x}>{x}</option>)}
              </select>
              <button className="secondary" onClick={exportCSV}><Download size={16}/> Export CSV</button>
            </div>

            <section className="panel">
              <LeadTable leads={filtered} onOpen={setSelected} onEdit={openEdit}/>
              {filtered.length === 0 && <div className="empty">No leads yet. Add your first prospect.</div>}
            </section>
          </>}

          {page === 'Messages' && <>
            <div className="page-heading">
              <div><p className="eyebrow">OUTREACH WORKSPACE</p><h1>Message drafts</h1><p className="muted">Create and review messages. Sending is not enabled in this build.</p></div>
            </div>
            <div className="notice-card warning">
              <div className="notice-icon"><AlertTriangle size={20}/></div>
              <div><strong>WhatsApp sending is not connected</strong><p>Only message people who explicitly opted in, using approved templates where required.</p></div>
            </div>
            <div className="message-grid">
              {leads.map(l => (
                <div className="panel message-card" key={l.id}>
                  <div className="panel-head">
                    <div><h3>{l.business_name}</h3><p className="muted">{l.town || 'Location not set'} · {l.industry || 'Industry not set'}</p></div>
                    <Status value={l.consent_status}/>
                  </div>
                  <p className="draft">Hi {l.business_name} team, I came across your business and wanted to introduce PixelForge Web. We build professional websites that help businesses showcase their services and make it easier for customers to enquire. Would you be open to receiving a short website concept?</p>
                  <div className="card-actions">
                    <button className="secondary" onClick={() => copy(`Hi ${l.business_name} team, I came across your business and wanted to introduce PixelForge Web. We build professional websites that help businesses showcase their services and make it easier for customers to enquire. Would you be open to receiving a short website concept?`)}><Copy size={15}/> Copy draft</button>
                    <span className={permitted(l) ? 'consent-ok' : 'consent-no'}>{permitted(l) ? 'Permission recorded' : 'No permission recorded'}</span>
                  </div>
                </div>
              ))}
            </div>
          </>}

          {page === 'Consent' && <>
            <div className="page-heading">
              <div><p className="eyebrow">CONTACT PERMISSIONS</p><h1>Consent records</h1><p className="muted">Keep an auditable record of who agreed to receive messages.</p></div>
            </div>
            <div className="notice-card warning">
              <div className="notice-icon"><ShieldCheck size={20}/></div>
              <div><strong>A phone number is not consent.</strong><p>Record the person's affirmative permission, how it was obtained, when it was obtained and the exact wording they agreed to.</p></div>
            </div>
            <section className="panel consent-form">
              <h2>Record permission</h2>
              <form onSubmit={saveConsent}>
                <label>Business / contact</label>
                <select value={consent.leadId} onChange={e => setConsent({...consent, leadId: e.target.value})} required>
                  <option value="">Choose a lead…</option>
                  {leads.map(l => <option key={l.id} value={l.id}>{l.business_name}</option>)}
                </select>
                <label>How was permission obtained?</label>
                <select value={consent.method} onChange={e => setConsent({...consent, method: e.target.value})}>
                  <option>Website checkbox</option>
                  <option>Customer-initiated WhatsApp</option>
                  <option>Written agreement</option>
                  <option>In-person recorded permission</option>
                  <option>Other documented method</option>
                </select>
                <label>Date permission was given</label>
                <input type="date" value={consent.date} onChange={e => setConsent({...consent, date: e.target.value})} required/>
                <label>Exact wording / evidence</label>
                <textarea value={consent.wording} onChange={e => setConsent({...consent, wording: e.target.value})} required/>
                <button className="primary" type="submit"><ShieldCheck size={16}/> Save consent record</button>
              </form>
            </section>
            <section className="panel">
              <div className="panel-head"><h2>Current contact status</h2></div>
              {leads.map(l => (
                <div className="consent-row" key={l.id}>
                  <div><strong>{l.business_name}</strong><small>{l.phone || 'No phone number'}</small></div>
                  <Status value={l.consent_status}/>
                </div>
              ))}
            </section>
          </>}

          {page === 'Settings' && <>
            <div className="page-heading">
              <div><p className="eyebrow">CONFIGURATION</p><h1>Settings</h1><p className="muted">Manage your connected services.</p></div>
            </div>
            <section className="panel settings-panel">
              <h2>Connection status</h2>
              <div className="setting-row"><div><strong>Supabase database</strong><small>Connected using your public key.</small></div><Status value="Configured"/></div>
              <div className="setting-row"><div><strong>WhatsApp Business Cloud</strong><small>Not connected. No messages can be sent from this app.</small></div><Status value="Not connected"/></div>
              <div className="setting-row"><div><strong>AI research engine</strong><small>Not connected. Lead discovery is not automatic yet.</small></div><Status value="Not connected"/></div>
              <div className="setting-row"><div><strong>Daily research target</strong><small>Target: 50 prospects per day.</small></div><Status value="Planned"/></div>
              <div className="notice-card">
                <div className="notice-icon"><AlertTriangle size={20}/></div>
                <div><strong>Security rule</strong><p>Never put secret keys or service-role keys in frontend code.</p></div>
              </div>
              <button className="secondary" onClick={exportCSV}><Download size={16}/> Export all leads</button>
            </section>
          </>}
        </div>
      </main>

      {showForm && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className="modal">
            <div className="modal-head">
              <div><p className="eyebrow">PROSPECT RECORD</p><h2>{editing ? 'Edit lead' : 'Add a business'}</h2></div>
              <button className="icon-btn" onClick={() => setShowForm(false)}><X/></button>
            </div>
            <form onSubmit={saveLead} className="lead-form">
              <div className="field full-field"><label>Business name *</label><input required value={form.business_name} onChange={e => setForm({...form, business_name: e.target.value})}/></div>
              <div className="field"><label>Town</label><input value={form.town} onChange={e => setForm({...form, town: e.target.value})}/></div>
              <div className="field"><label>Province</label><input value={form.province} onChange={e => setForm({...form, province: e.target.value})}/></div>
              <div className="field"><label>Industry</label><input value={form.industry} onChange={e => setForm({...form, industry: e.target.value})}/></div>
              <div className="field"><label>Phone</label><input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}/></div>
              <div className="field full-field"><label>Website URL</label><input type="url" value={form.website} onChange={e => setForm({...form, website: e.target.value})}/></div>
              <div className="field full-field">
                <label>Website status</label>
                <select value={form.website_status} onChange={e => setForm({...form, website_status: e.target.value})}>
                  <option>Not checked</option>
                  <option>No site found — needs verification</option>
                  <option>No standalone site surfaced</option>
                  <option>Has custom domain</option>
                  <option>Social / directory only</option>
                  <option>Hosted business page</option>
                </select>
              </div>
              <div className="field full-field"><label>Research source URL</label><input type="url" value={form.source_url} onChange={e => setForm({...form, source_url: e.target.value})}/></div>
              <div className="field full-field"><label>Why a website could help</label><textarea value={form.reason} onChange={e => setForm({...form, reason: e.target.value})}/></div>
              <div className="field">
                <label>Pipeline status</label>
                <select value={form.status} onChange={e => setForm({...form, status: e.target.value})}>
                  {['New', 'Research needed', 'Qualified', 'Contacted', 'Replied', 'Not interested'].map(x => <option key={x}>{x}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Consent status</label>
                <select value={form.consent_status} onChange={e => setForm({...form, consent_status: e.target.value})}>
                  <option>Not recorded</option><option>Granted</option><option>Withdrawn</option>
                </select>
              </div>
              <div className="field full-field"><label>Notes</label><textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})}/></div>
              <div className="form-footer">
                <button type="button" className="secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save lead'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setSelected(null); }}>
          <div className="modal detail-modal">
            <div className="modal-head">
              <div><p className="eyebrow">LEAD DETAILS</p><h2>{selected.business_name}</h2></div>
              <button className="icon-btn" onClick={() => setSelected(null)}><X/></button>
            </div>
            <div className="detail-list">
              <Detail icon={MapPin} label="Location" value={[selected.town, selected.province].filter(Boolean).join(', ') || 'Not provided'}/>
              <Detail icon={Globe} label="Website" value={selected.website || selected.website_status || 'Not checked'}/>
              <Detail icon={Phone} label="Phone" value={selected.phone || 'Not provided'}/>
              <Detail icon={ShieldCheck} label="Consent" value={selected.consent_status}/>
            </div>
            <p className="detail-reason">{selected.reason || 'No opportunity notes added.'}</p>
            {selected.source_url && <a className="source-link" href={selected.source_url} target="_blank" rel="noreferrer">Open research source <ExternalLink size={14}/></a>}
            <div className="form-footer">
              <button className="danger" onClick={() => deleteLead(selected.id)}><Trash2 size={15}/> Delete</button>
              <button className="secondary" onClick={() => { openEdit(selected); setSelected(null); }}>Edit lead</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{hint}</small></div>;
}

function Status({ value }) {
  const cls = value === 'Granted' || value === 'Configured'
    ? 'good'
    : value === 'Withdrawn' || value === 'Not connected'
      ? 'bad'
      : 'neutral';

  return <span className={`status ${cls}`}>{value || 'Unknown'}</span>;
}

function LeadTable({ leads, onOpen, onEdit }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Business</th><th>Location</th><th>Industry</th><th>Website</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {leads.map(l => (
            <tr key={l.id} onClick={() => onOpen(l)}>
              <td><strong>{l.business_name}</strong><small>{l.phone || 'No phone'}</small></td>
              <td>{[l.town, l.province].filter(Boolean).join(', ') || '—'}</td>
              <td>{l.industry || '—'}</td>
              <td><span className="website-cell">{l.website ? 'Website added' : l.website_status || 'Not checked'}</span></td>
              <td><Status value={l.status}/></td>
              <td><button className="tiny-btn" onClick={e => { e.stopPropagation(); onEdit(l); }}>Edit</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {leads.length === 0 && <div className="empty">No leads yet. Add your first prospect.</div>}
    </div>
  );
}

function Detail({ icon: Icon, label, value }) {
  return <div className="detail-item"><Icon size={17}/><div><small>{label}</small><strong>{value}</strong></div></div>;
}
