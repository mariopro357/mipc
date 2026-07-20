const API_BASE = 'http://localhost:5000/api';

const app = {
    currentToken: localStorage.getItem('token'),
    currentUser: JSON.parse(localStorage.getItem('user') || '{}'),
    currentOfferId: null,
    chatInterval: null,

    init() {
        if (this.currentToken) {
            this.showDashboard();
        }
    },

    showSection(id) {
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(id).classList.add('active');
        if (id === 'p2pSection') {
            this.loadMarket();
            this.loadMyOffers();
        }
        if (id !== 'chatSection' && this.chatInterval) {
            clearInterval(this.chatInterval);
            this.chatInterval = null;
        }
    },

    showP2PTab(tabName) {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        event.target.classList.add('active');
        document.getElementById('marketTab').classList.add('hidden');
        document.getElementById('myOffersTab').classList.add('hidden');
        document.getElementById('createOfferTab').classList.add('hidden');
        document.getElementById(tabName + 'Tab').classList.remove('hidden');
        
        if (tabName === 'market') this.loadMarket();
        if (tabName === 'myOffers') this.loadMyOffers();
    },

    async apiCall(endpoint, method = 'GET', body = null) {
        const options = {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.currentToken}`
            }
        };
        if (body) options.body = JSON.stringify(body);
        
        try {
            const res = await fetch(`${API_BASE}${endpoint}`, options);
            if (res.status === 401) { this.logout(); return null; }
            const data = await res.json();
            if (!res.ok) { alert(data || 'Error en la operación'); return null; }
            return data;
        } catch (e) {
            alert('Error de conexión con el servidor');
            return null;
        }
    },

    async login() {
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ username, password })
        });
        
        const data = await res.json();
        if (!res.ok) { alert(data); return; }
        
        this.currentToken = data.token;
        this.currentUser = { id: data.usuarioId, username: data.username, saldo: data.saldo };
        localStorage.setItem('token', this.currentToken);
        localStorage.setItem('user', JSON.stringify(this.currentUser));
        this.showDashboard();
    },

    async register() {
        const username = document.getElementById('regUsername').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ username, email, password })
        });
        
        const data = await res.json();
        if (!res.ok) { alert(data); return; }
        alert('Registrado exitosamente! Ahora inicia sesión.');
        this.showSection('loginSection');
    },

    logout() {
        this.currentToken = null;
        this.currentUser = {};
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (this.chatInterval) clearInterval(this.chatInterval);
        this.chatInterval = null;
        this.showSection('loginSection');
    },

    showDashboard() {
        document.getElementById('userInfo').style.display = 'flex';
        document.getElementById('usernameDisplay').textContent = this.currentUser.username;
        this.updateBalance();
        this.loadProfile();
        this.showSection('dashboardSection');
    },

    async updateBalance() {
        const data = await this.apiCall('/auth/saldo');
        if (data) {
            this.currentUser.saldo = data.saldo;
            document.getElementById('balanceDisplay').textContent = data.saldo.toFixed(4) + ' vCoins';
        }
    },

    async loadProfile() {
        const data = await this.apiCall('/auth/perfil');
        if (!data) return;
        document.getElementById('profileInfo').innerHTML = `
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:15px;">
                <div><strong>Usuario:</strong> ${data.username}</div>
                <div><strong>Nivel:</strong> ${data.nivel} → ${data.siguienteNivel}</div>
                <div><strong>Victorias para subir:</strong> ${data.victoriasParaSubir}</div>
                <div><strong>Saldo:</strong> ${data.saldo.toFixed(4)} vCoins</div>
                <div><strong>Puede vender:</strong> ${data.puedeVenderMonedas ? '✅ Sí' : '❌ No (debe apostar primero)'}</div>
                <div><strong>KYC Verificado:</strong> ${data.kycVerificado ? '✅ Sí' : '❌ No'}</div>
            </div>
        `;
    },

    async loadMarket() {
        const data = await this.apiCall('/mercado/ofertas');
        if (!data) return;
        
        const container = document.getElementById('marketList');
        if (data.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#666; padding:20px;">No hay ofertas disponibles en este momento.</p>';
            return;
        }
        
        container.innerHTML = `
            <div style="overflow-x:auto;">
                <table class="table">
                    <thead><tr><th>Vendedor</th><th>Cantidad</th><th>Precio/10</th><th>Total USD</th><th>Acción</th></tr></thead>
                    <tbody>
                        ${data.map(o => `
                            <tr>
                                <td><strong>${o.vendedor}</strong><br><span style="color:#888; font-size:11px;">${o.nivelVendedor || 'Novato'}</span></td>
                                <td>${parseFloat(o.cantidadMonedas).toFixed(4)} vCoins</td>
                                <td>$${parseFloat(o.precioUsdPorDiez).toFixed(2)}</td>
                                <td><strong>$${parseFloat(o.precioTotalUsd).toFixed(2)}</strong></td>
                                <td><button class="btn" onclick="app.openOfferChat(${o.id}, '${o.vendedor}')">Comprar / Chat</button></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async loadMyOffers() {
        const data = await this.apiCall('/mercado/mis-ofertas');
        if (!data) return;
        
        const container = document.getElementById('myOffersList');
        if (data.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#666; padding:20px;">No tienes ofertas activas.</p>';
            return;
        }
        
        container.innerHTML = `
            <div style="overflow-x:auto;">
                <table class="table">
                    <thead><tr><th>ID</th><th>Rol</th><th>Cantidad</th><th>Total USD</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                        ${data.map(o => `
                            <tr>
                                <td>#${o.id}</td>
                                <td>${o.soyElVendedor ? '🏪 Vendedor' : '🛒 Comprador'}<br><span style="color:#888; font-size:11px;">vs ${o.soyElVendedor ? (o.comprador || '---') : o.vendedor}</span></td>
                                <td>${parseFloat(o.cantidadMonedas).toFixed(4)} vCoins</td>
                                <td>$${parseFloat(o.precioTotalUsd).toFixed(2)}</td>
                                <td><span class="status ${o.estado.toLowerCase()}">${o.estado}</span></td>
                                <td>
                                    <div class="offer-actions">
                                        ${(o.estado === 'Abierta' || o.estado === 'PendienteAceptacion' || o.estado === 'Bloqueada') && o.soyElVendedor ? 
                                            `<button class="btn btn-danger" onclick="app.cancelOffer(${o.id})">Cancelar</button>` : ''}
                                        <button class="btn btn-secondary" onclick="app.openOfferChat(${o.id}, '${o.soyElVendedor ? (o.comprador || 'Comprador') : o.vendedor}')">💬 Chat</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    },

    async createOffer() {
        const amount = parseFloat(document.getElementById('offerAmount').value);
        const price = parseFloat(document.getElementById('offerPrice').value);
        
        if (!amount || amount < 10) { alert('La cantidad mínima es de 10 monedas.'); return; }
        if (!price || price <= 0) { alert('El precio debe ser mayor a cero.'); return; }
        
        const data = await this.apiCall('/mercado/ofertas', 'POST', { cantidadMonedas: amount, precioUsdPorDiez: price });
        if (data) { 
            alert('Oferta creada: ' + data.mensaje); 
            document.getElementById('offerAmount').value = '';
            document.getElementById('offerPrice').value = '';
            this.showP2PTab('myOffers');
        }
    },

    async cancelOffer(id) {
        if (!confirm('¿Estás seguro de cancelar esta oferta? Las monedas bloqueadas volverán a tu saldo.')) return;
        const data = await this.apiCall(`/mercado/ofertas/${id}/cancelar`, 'POST`);
        if (data) { alert(data.mensaje); this.loadMyOffers(); }
    },

    async openOfferChat(offerId, otherUser) {
        this.currentOfferId = offerId;
        document.getElementById('chatOfferId').textContent = offerId;
        document.getElementById('chatOtherUser').textContent = otherUser ? `Conversación con: ${otherUser}` : '';
        this.showSection('chatSection');
        
        await this.loadChat();
        this.chatInterval = setInterval(() => this.loadChat(), 2000);
    },

    async loadChat() {
        const messages = await this.apiCall(`/mercado/ofertas/${this.currentOfferId}/chat`);
        if (!messages) return;
        
        const container = document.getElementById('chatMessages');
        
        if (messages.length === 0) {
            container.innerHTML = '<div class="empty-chat">No hay mensajes aún. Comienza la conversación.</div>';
        } else {
            container.innerHTML = messages.map(m => {
                const isMe = m.senderId === this.currentUser.id;
                const time = new Date(m.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
                const senderName = isMe ? 'Tú' : `Usuario ${m.senderId}`;
                
                let content = '';
                if (m.message) content += m.message;
                if (m.imageUrl) content += `<br><img src="${m.imageUrl}" class="message-image" onclick="window.open('${m.imageUrl}', '_blank')" title="Click para ampliar">`;
                
                return `
                    <div class="message ${isMe ? 'sent' : 'received'}">
                        <div class="message-sender">${senderName}</div>
                        <div class="message-content">${content}</div>
                        <div class="message-time">${time}</div>
                    </div>
                `;
            }).join('');
            
            container.scrollTop = container.scrollHeight;
        }
        
        this.loadOfferStatus();
    },

    async loadOfferStatus() {
        const offers = await this.apiCall('/mercado/mis-ofertas');
        if (!offers) return;
        const offer = offers.find(o => o.id === this.currentOfferId);
        if (!offer) return;
        
        const statusClass = offer.estado.toLowerCase();
        document.getElementById('chatStatus').innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div><strong>Estado:</strong> <span class="status ${statusClass}">${offer.estado}</span></div>
                <div style="font-size:12px; color:#888;">
                    ${offer.soyElVendedor ? '🏪 Eres el vendedor' : '🛒 Eres el comprador'}
                </div>
            </div>
        `;
        this.updateChatActions(offer);
    },

    updateChatActions(offer) {
        const container = document.getElementById('chatActions');
        let html = '';
        
        if (offer.soyElVendedor && offer.estado === 'PendienteAceptacion') {
            html += `<button class="btn btn-success" onclick="app.acceptOffer(${offer.id})">✅ Aceptar Oferta</button>`;
            html += `<button class="btn btn-danger" onclick="app.cancelOffer(${offer.id})">❌ Rechazar / Cancelar</button>`;
        } else if (offer.soyElVendedor && offer.estado === 'Bloqueada') {
            html += `<button class="btn btn-success" onclick="app.releasePayment(${offer.id})">💰 Confirmar Pago y Liberar Monedas</button>`;
        } else if (!offer.soyElVendedor && offer.estado === 'Abierta') {
            html += `<button class="btn" onclick="app.reserveOffer(${offer.id})">🛒 Reservar / Comprar</button>`;
        } else if (!offer.soyElVendedor && offer.estado === 'Bloqueada') {
            html += `<button class="btn" onclick="app.uploadProof(${offer.id})">📸 Subir Comprobante de Pago</button>`;
        } else if (offer.estado === 'Completada') {
            html += `<span style="color:#27ae60; font-weight:bold;">✅ Transacción completada</span>`;
        } else if (offer.estado === 'Cancelada') {
            html += `<span style="color:#e74c3c; font-weight:bold;">❌ Oferta cancelada</span>`;
        }
        
        container.innerHTML = html;
    },

    async sendMessage() {
        const input = document.getElementById('chatInput');
        const message = input.value.trim();
        if (!message) return;
        
        const data = await this.apiCall(`/mercado/ofertas/${this.currentOfferId}/chat`, 'POST', { message });
        if (data) {
            input.value = '';
            this.loadChat();
        }
    },

    async reserveOffer(id) {
        const data = await this.apiCall(`/mercado/ofertas/${id}/reservar`, 'POST`);
        if (data) { alert(data.mensaje); this.loadChat(); this.loadMyOffers(); }
    },

    async acceptOffer(id) {
        const data = await this.apiCall(`/mercado/ofertas/${id}/aceptar`, 'POST`);
        if (data) { alert(data.mensaje); this.loadChat(); this.loadMyOffers(); }
    },

    async uploadProof(id) {
        const url = prompt('URL de la imagen del comprobante:');
        if (!url) return;
        const data = await this.apiCall(`/mercado/ofertas/${id}/comprobante`, 'POST', url);
        if (data) { alert(data.mensaje); this.loadChat(); }
    },

    async releasePayment(id) {
        if (!confirm('¿Confirmas que recibiste el pago del comprador? Esta acción no se puede deshacer.')) return;
        const data = await this.apiCall(`/mercado/ofertas/${id}/liberar`, 'POST`);
        if (data) { alert(data.mensaje); this.loadChat(); this.loadMyOffers(); }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
