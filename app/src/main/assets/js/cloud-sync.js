(function(global) {
  'use strict';

  var KEY_PLAYER_ID = 'indomaret_life3d_player_id_v1';
  var KEY_LAST_SYNC = 'indomaret_life3d_last_sync_v1';

  function generatePlayerId() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = 'IND-';
    for (var i = 0; i < 6; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  function CloudSync() {
    this.playerId = this._loadOrCreatePlayerId();
    this.status = 'idle'; // 'unconfigured' | 'syncing' | 'synced' | 'offline' | 'error'
    this.statusText = 'Memeriksa Cloud...';
    this.lastSyncAt = localStorage.getItem(KEY_LAST_SYNC) || '';
    this.debounceTimer = null;
    this.isSyncing = false;
    this.pendingSaveData = null;
    this.listeners = [];
    this._refreshConfigState();
  }

  CloudSync.prototype._loadOrCreatePlayerId = function() {
    try {
      var id = localStorage.getItem(KEY_PLAYER_ID);
      if (id && id.length >= 4) return id;
      id = generatePlayerId();
      localStorage.setItem(KEY_PLAYER_ID, id);
      return id;
    } catch (e) {
      return generatePlayerId();
    }
  };

  CloudSync.prototype.getCredentials = function() {
    var base = global.APP_CONFIG || {};
    var url = (base.CLOUD_URL || '').trim().replace(/\/+$/, '');
    var key = (base.CLOUD_KEY || '').trim();

    var configured = (
      url.indexOf('https://') === 0 &&
      key.length > 20
    );

    return {
      url: url,
      key: key,
      tableStats: base.TABLE_STATS || 'indomaret_store_stats',
      tableHistory: base.TABLE_HISTORY || 'indomaret_shift_history',
      configured: configured
    };
  };

  CloudSync.prototype.setPlayerId = function(newId) {
    var cleaned = (newId || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleaned.length < 4) return false;
    this.playerId = cleaned;
    try { localStorage.setItem(KEY_PLAYER_ID, cleaned); } catch (e) {}
    this._emit();
    return true;
  };

  CloudSync.prototype.onStatusChange = function(fn) {
    this.listeners.push(fn);
  };

  CloudSync.prototype._setStatus = function(status, text) {
    this.status = status;
    this.statusText = text;
    this._emit();
  };

  CloudSync.prototype._emit = function() {
    for (var i = 0; i < this.listeners.length; i++) {
      try {
        this.listeners[i]({
          status: this.status,
          text: this.statusText,
          playerId: this.playerId,
          lastSyncAt: this.lastSyncAt
        });
      } catch (e) {}
    }
  };

  CloudSync.prototype._refreshConfigState = function() {
    var creds = this.getCredentials();
    if (!creds.configured) {
      this._setStatus('unconfigured', 'Mode Lokal');
    } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this._setStatus('offline', 'Offline (Tersimpan Lokal)');
    } else {
      this._setStatus('synced', this.lastSyncAt ? ('Cloud Aktif • ' + this.lastSyncAt) : 'Cloud Save Aktif');
    }
  };

  // Supports both new publishable keys (sb_publishable_...) and legacy JWT keys (eyJ...)
  CloudSync.prototype._headers = function(creds, extra) {
    var h = {
      'apikey': creds.key,
      'Content-Type': 'application/json'
    };
    // Only attach Authorization Bearer if key is a 3-part JWT (prevents HTTP 401 with sb_publishable_ keys)
    if (creds.key.split('.').length === 3) {
      h['Authorization'] = 'Bearer ' + creds.key;
    }
    if (extra) {
      for (var k in extra) h[k] = extra[k];
    }
    return h;
  };

  CloudSync.prototype._formatNowTime = function() {
    var d = new Date();
    var hh = d.getHours();
    var mm = d.getMinutes();
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  };

  CloudSync.prototype.toDbRow = function(saveData) {
    return {
      player_id: this.playerId,
      store_name: saveData.storeName || 'Indomaret Cabang Utama',
      money: Math.round(saveData.money || 0),
      day: Math.max(1, Math.round(saveData.day || 1)),
      time_minutes: Number((saveData.timeMinutes || 420).toFixed(2)),
      rating: Number((saveData.rating || 4.7).toFixed(2)),
      energy: Number((saveData.energy || 100).toFixed(2)),
      warehouse_crates: Math.max(0, Math.round(saveData.warehouseCrates || 0)),
      customers_served: Math.max(0, Math.round(saveData.customersServed || 0)),
      today_income: Math.round(saveData.todayIncome || 0),
      today_served: Math.max(0, Math.round(saveData.todayServed || 0)),
      total_revenue: Math.round(saveData.totalRevenue || 0),
      upgrades: saveData.upgrades || { fastScan: false, promoJSM: false, autoCashier: false, energyCoffee: false },
      shelves_stock: saveData.shelvesStock || {},
      updated_at: new Date().toISOString()
    };
  };

  CloudSync.prototype.fromDbRow = function(row) {
    if (!row) return null;
    return {
      storeName: row.store_name || 'Indomaret Cabang Utama',
      money: Number(row.money != null ? row.money : 250000),
      day: Number(row.day != null ? row.day : 1),
      timeMinutes: Number(row.time_minutes != null ? row.time_minutes : 420),
      rating: Number(row.rating != null ? row.rating : 4.7),
      energy: Number(row.energy != null ? row.energy : 100),
      warehouseCrates: Number(row.warehouse_crates != null ? row.warehouse_crates : 8),
      customersServed: Number(row.customers_served != null ? row.customers_served : 0),
      todayIncome: Number(row.today_income != null ? row.today_income : 0),
      todayServed: Number(row.today_served != null ? row.today_served : 0),
      totalRevenue: Number(row.total_revenue != null ? row.total_revenue : 0),
      upgrades: row.upgrades || { fastScan: false, promoJSM: false, autoCashier: false, energyCoffee: false },
      shelvesStock: row.shelves_stock || {},
      updatedAt: row.updated_at || new Date().toISOString()
    };
  };

  CloudSync.prototype.scheduleSave = function(saveData, immediate) {
    this.pendingSaveData = saveData;
    var creds = this.getCredentials();
    if (!creds.configured) {
      this._setStatus('unconfigured', 'Mode Lokal');
      return;
    }

    var self = this;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    if (immediate) {
      this.pushNow(saveData);
    } else {
      this.debounceTimer = setTimeout(function() {
        self.pushNow(self.pendingSaveData);
      }, 1200);
    }
  };

  CloudSync.prototype.pushNow = function(saveData) {
    var self = this;
    var creds = this.getCredentials();
    if (!creds.configured) {
      this._setStatus('unconfigured', 'Mode Lokal');
      return Promise.resolve({ ok: false, reason: 'unconfigured' });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this._setStatus('offline', 'Offline (Tersimpan Lokal)');
      return Promise.resolve({ ok: false, reason: 'offline' });
    }
    if (!saveData) return Promise.resolve({ ok: false, reason: 'empty' });

    this.isSyncing = true;
    this._setStatus('syncing', 'Menyimpan ke Cloud...');

    var endpoint = creds.url + '/rest/v1/' + creds.tableStats + '?on_conflict=player_id';
    var payload = this.toDbRow(saveData);

    return fetch(endpoint, {
      method: 'POST',
      keepalive: true,
      headers: this._headers(creds, {
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify(payload)
    }).then(function(res) {
      self.isSyncing = false;
      if (!res.ok) {
        return res.text().then(function(errTxt) {
          self._setStatus('error', 'Sinkron Tertunda (Lokal Aman)');
          return { ok: false, status: res.status, error: errTxt };
        });
      }
      var t = self._formatNowTime();
      self.lastSyncAt = t;
      try { localStorage.setItem(KEY_LAST_SYNC, t); } catch (e) {}
      self._setStatus('synced', 'Tersimpan Cloud • ' + t);
      return { ok: true };
    }).catch(function() {
      self.isSyncing = false;
      self._setStatus('offline', 'Offline (Tersimpan Lokal)');
      return { ok: false, reason: 'network' };
    });
  };

  CloudSync.prototype.pullFromCloud = function(targetPlayerId) {
    var self = this;
    var creds = this.getCredentials();
    var pid = (targetPlayerId || this.playerId).trim().toUpperCase();

    if (!creds.configured) {
      this._setStatus('unconfigured', 'Mode Lokal');
      return Promise.resolve({ ok: false, reason: 'unconfigured' });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this._setStatus('offline', 'Offline (Tersimpan Lokal)');
      return Promise.resolve({ ok: false, reason: 'offline' });
    }

    this._setStatus('syncing', 'Memuat Data Cloud...');
    var endpoint = creds.url + '/rest/v1/' + creds.tableStats +
      '?player_id=eq.' + encodeURIComponent(pid) + '&select=*&limit=1';

    return fetch(endpoint, {
      method: 'GET',
      headers: this._headers(creds)
    }).then(function(res) {
      if (!res.ok) {
        return res.text().then(function(errTxt) {
          self._setStatus('error', 'Sinkron Tertunda (Lokal Aman)');
          return { ok: false, status: res.status, error: errTxt };
        });
      }
      return res.json().then(function(rows) {
        if (Array.isArray(rows) && rows.length > 0) {
          var t = self._formatNowTime();
          self.lastSyncAt = t;
          try { localStorage.setItem(KEY_LAST_SYNC, t); } catch (e) {}
          self._setStatus('synced', 'Sinkron Cloud • ' + t);
          return { ok: true, found: true, data: self.fromDbRow(rows[0]) };
        }
        self._setStatus('synced', 'Cloud Save Aktif');
        return { ok: true, found: false, data: null };
      });
    }).catch(function() {
      self._setStatus('offline', 'Offline (Tersimpan Lokal)');
      return { ok: false, reason: 'network' };
    });
  };

  CloudSync.prototype.logShiftHistory = function(dayNumber, served, dailyIncome, endingMoney, endingRating) {
    var creds = this.getCredentials();
    if (!creds.configured || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return Promise.resolve({ ok: false });
    }

    var endpoint = creds.url + '/rest/v1/' + creds.tableHistory;
    var payload = {
      player_id: this.playerId,
      day_number: dayNumber,
      customers_served: served,
      daily_income: Math.round(dailyIncome),
      ending_money: Math.round(endingMoney),
      ending_rating: Number(endingRating.toFixed(2))
    };

    return fetch(endpoint, {
      method: 'POST',
      keepalive: true,
      headers: this._headers(creds, { 'Prefer': 'return=minimal' }),
      body: JSON.stringify(payload)
    }).then(function(res) {
      return { ok: res.ok, status: res.status };
    }).catch(function() {
      return { ok: false };
    });
  };

  CloudSync.prototype.fetchShiftHistory = function() {
    var creds = this.getCredentials();
    if (!creds.configured || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return Promise.resolve([]);
    }
    var endpoint = creds.url + '/rest/v1/' + creds.tableHistory +
      '?player_id=eq.' + encodeURIComponent(this.playerId) +
      '&order=recorded_at.desc&limit=5';

    return fetch(endpoint, {
      method: 'GET',
      headers: this._headers(creds)
    }).then(function(res) {
      if (!res.ok) return [];
      return res.json();
    }).catch(function() {
      return [];
    });
  };

  global.CloudSync = CloudSync;
})(window);
