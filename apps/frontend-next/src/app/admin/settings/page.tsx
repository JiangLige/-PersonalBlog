'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Settings, Upload, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, type AdminSettingRecord } from '@/services/api';
import { compressImageForAvatar } from '@/lib/compressImage';
import AdminLayout from '@/components/AdminLayout';
import '@/styles/blog-dashboard.css';

const LOCAL_AVATAR_KEY = 'admin_local_avatar';
const SETTINGS_KEYS = ['site_name', 'site_description', 'author_name', 'author_bio', 'footer_text'] as const;

function resolveStoredAvatar(settings: AdminSettingRecord): string {
  try {
    const local = localStorage.getItem(LOCAL_AVATAR_KEY);
    if (local) return local;
  } catch {
    // ignore
  }
  if (settings.author_avatar) return settings.author_avatar;
  try {
    const raw = localStorage.getItem('user');
    if (raw) {
      const u = JSON.parse(raw) as Record<string, string>;
      return u.avatar || u.avatarUrl || '';
    }
  } catch {
    // ignore
  }
  return '';
}

export default function AdminSettingsPage() {
  const { signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AdminSettingRecord>({});
  const [settingsDraft, setSettingsDraft] = useState<AdminSettingRecord>({});
  const [userDisplay, setUserDisplay] = useState({ name: '我', avatar: '' });
  const [msg, setMsg] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const toast = (t: string) => {
    setMsg(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMsg(''), 2200);
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminSettings();
      setSettings(res || {});
      setSettingsDraft(res || {});
      const avatar = resolveStoredAvatar(res || {});
      setUserDisplay((prev) => ({ ...prev, avatar }));
    } catch {
      toast('加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : {};
      setUserDisplay((prev) => ({
        ...prev,
        name: u.nickname || u.username || u.name || '我',
      }));
    } catch {
      // ignore
    }
    loadSettings();
  }, []);

  const persistAvatarLocally = (dataUrl: string) => {
    localStorage.setItem(LOCAL_AVATAR_KEY, dataUrl);
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw) as Record<string, unknown>;
        u.avatar = dataUrl;
        localStorage.setItem('user', JSON.stringify(u));
      }
    } catch {
      // ignore
    }
    setUserDisplay((prev) => ({ ...prev, avatar: dataUrl }));
  };

  const applyLocalAvatar = (dataUrl: string) => {
    persistAvatarLocally(dataUrl);
    toast('头像已更新');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('请选择图片文件');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast('图片不能超过 2MB');
      return;
    }
    e.target.value = '';
    try {
      const compressed = await compressImageForAvatar(file);
      applyLocalAvatar(compressed);
    } catch {
      toast('图片处理失败，请换一张试试');
    }
  };

  const clearLocalAvatar = () => {
    localStorage.removeItem(LOCAL_AVATAR_KEY);
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw) as Record<string, unknown>;
        delete u.avatar;
        delete u.avatarUrl;
        localStorage.setItem('user', JSON.stringify(u));
      }
    } catch {
      // ignore
    }
    setUserDisplay((prev) => ({ ...prev, avatar: '' }));
    toast('已恢复默认头像');
  };

  const buildSettingsPayload = (): { payload: AdminSettingRecord; avatarSkipped: boolean } => {
    const payload: AdminSettingRecord = {};
    for (const key of SETTINGS_KEYS) {
      const val = settingsDraft[key];
      if (val !== undefined && val !== null) payload[key] = val;
    }
    let avatarSkipped = false;
    const avatar = userDisplay.avatar;
    if (!avatar) {
      payload.author_avatar = '';
    } else if (avatar.startsWith('data:image')) {
      if (avatar.length <= 60000) {
        payload.author_avatar = avatar;
      } else {
        avatarSkipped = true;
      }
    } else {
      payload.author_avatar = avatar;
    }
    return { payload, avatarSkipped };
  };

  const saveSettings = async () => {
    try {
      const { payload, avatarSkipped } = buildSettingsPayload();
      await api.updateAdminSettings(payload);
      if (avatarSkipped) {
        toast('设置已保存；头像过大，请重新上传');
      } else {
        toast('已保存');
      }
      await loadSettings();
    } catch {
      toast('保存失败');
    }
  };

  const handleLogout = async () => {
    if (!confirm('确定退出登录？')) return;
    try {
      await signOut();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/';
    } catch {
      toast('退出失败');
    }
  };

  const labels: Record<string, string> = {
    site_name: '站点名称',
    site_description: '站点描述',
    author_name: '作者',
    author_bio: '作者简介',
    footer_text: '页脚文字',
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="bd-loading">加载中…</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      {msg && <div className="bd-toast">{msg}</div>}
      <div className="bd-panel" style={{ maxWidth: 560 }}>
        <div className="bd-panel-header">
          <h1>博客设置</h1>
          <p>自定义博客展示信息</p>
        </div>
        <div className="bd-form-grid">
          <div>
            <label className="bd-form-label">管理员头像</label>
            <div className="bd-avatar-settings">
              <div className="bd-avatar bd-avatar--large">
                {userDisplay.avatar ? (
                  <img src={userDisplay.avatar} alt="" />
                ) : (
                  userDisplay.name[0]?.toUpperCase()
                )}
              </div>
              <div className="bd-avatar-settings-actions">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="bd-avatar-file-input"
                  onChange={handleAvatarUpload}
                />
                <button
                  type="button"
                  className="bd-btn bd-btn-secondary"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  <Upload size={14} /> 从本地上传
                </button>
                {userDisplay.avatar && (
                  <button type="button" className="bd-btn bd-btn-ghost" onClick={clearLocalAvatar}>
                    恢复默认
                  </button>
                )}
                <p className="bd-avatar-settings-hint">
                  支持 JPG、PNG、GIF，最大 2MB（上传后自动压缩）。点击「保存设置」同步到服务器。
                </p>
              </div>
            </div>
          </div>
          {SETTINGS_KEYS.map((key) => (
            <div key={key}>
              <label className="bd-form-label">{labels[key]}</label>
              {key === 'author_bio' ? (
                <textarea
                  className="bd-input bd-textarea"
                  style={{ minHeight: 80 }}
                  value={settingsDraft[key] || ''}
                  onChange={(e) => setSettingsDraft((p) => ({ ...p, [key]: e.target.value }))}
                  rows={3}
                />
              ) : (
                <input
                  className="bd-input"
                  style={{ width: '100%' }}
                  value={settingsDraft[key] || ''}
                  onChange={(e) => setSettingsDraft((p) => ({ ...p, [key]: e.target.value }))}
                />
              )}
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" className="bd-btn bd-btn-ghost bd-btn-danger" onClick={handleLogout}>
              <LogOut size={14} /> 退出登录
            </button>
            <button type="button" className="bd-btn bd-btn-primary" onClick={saveSettings}>
              保存设置
            </button>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
