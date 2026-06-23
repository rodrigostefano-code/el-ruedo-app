import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { IonContent, IonIcon, IonSpinner, IonSegment, IonSegmentButton, IonLabel } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { db } from '../firebaseConfig';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { OrderService } from '../services/order.service';
import Chart from 'chart.js/auto';


@Component({
  selector: 'app-tab1',
  templateUrl: './tab1.page.html',
  styleUrls: ['./tab1.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, IonSpinner, IonSegment, IonSegmentButton, IonLabel]
  
})
export class Tab1Page implements OnInit, OnDestroy {
  @ViewChild('lineChart') lineChart!: ElementRef;
  chart: any;

  loading = true;
  
  // 👇 VARIABLES DEL INTERRUPTOR MAESTRO
  vistaActual: 'caja' | 'ranking' = 'caja';
  filtroTiempo: 'hoy' | 'semana' | 'quincena' | 'mes' = 'hoy';

  // 👇 VARIABLES CAJA GLOBAL
  ingresosHoy = 0;
  mesasActivas = 0;
  pedidosConcretados = 0;
  gananciaNeta = 0;
  ticketPromedio = 0;
  graficoData: number[] = [0, 0, 0, 0, 0, 0, 0];
  graficoLabels: string[] = ['', '', '', '', '', '', ''];

  // 👇 VARIABLES RANKING MOZOS
  todosLosPedidosPagados: any[] = []; // Memoria rápida
  rankingMozos: any[] = [];
  topMozo: any = null;

  private unsubscribeDashboard: any = null;

  constructor(
    private orderService: OrderService,
    private router: Router
  ) {}

  ngOnInit() {
    this.cargarDashboard();
  }

  ngOnDestroy() {
    if (this.unsubscribeDashboard) this.unsubscribeDashboard();
    if (this.chart) this.chart.destroy();
  }

  cargarDashboard() {
    const qPedidos = query(collection(db, "pedidos"));
    
    this.unsubscribeDashboard = onSnapshot(qPedidos, (snapshot) => {
      let activas = 0;
      const pagados: any[] = [];

      snapshot.forEach((doc) => {
        const pedido = doc.data();
        if (!pedido['fecha']) return;

        if (pedido['estado'] === 'pendiente' || pedido['estado'] === 'listo') {
          activas++;
        } else if (pedido['estado'] === 'pagado') {
          pagados.push(pedido);
        }
      });

      this.mesasActivas = activas;
      this.todosLosPedidosPagados = pagados;

      // Ejecutamos ambos motores de cálculo al instante
      this.calcularEstadisticasCaja();
      this.calcularRanking();
      
      this.loading = false;
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Error en Dashboard:", error);
    });
  }

  // ==========================================
  // 💰 MOTOR 1: CAJA GLOBAL
  // ==========================================
  calcularEstadisticasCaja() {
    const ahora = new Date();
    const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const finHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 23, 59, 59, 999);

    const diasSemana = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const ingresos7Dias = [0, 0, 0, 0, 0, 0, 0];
    const labels7Dias = ['', '', '', '', '', '', ''];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(ahora);
      d.setDate(ahora.getDate() - i);
      labels7Dias[6 - i] = diasSemana[d.getDay()];
    }

    let sumaHoy = 0;
    let concretados = 0;

    this.todosLosPedidosPagados.forEach((pedido) => {
      const fechaPedido = pedido['fecha'].toDate();
      const tiempoPedido = fechaPedido.getTime();

      // Ventas de HOY exacto
      if (tiempoPedido >= inicioHoy.getTime() && tiempoPedido <= finHoy.getTime()) {
        sumaHoy += (pedido.total || 0);
        concretados++;
      }

      // Llenar Gráfico Semanal
      const fechaLimpia = new Date(fechaPedido.getFullYear(), fechaPedido.getMonth(), fechaPedido.getDate()).getTime();
      const diffDias = Math.floor((inicioHoy.getTime() - fechaLimpia) / (1000 * 3600 * 24));

      if (diffDias >= 0 && diffDias <= 6) {
        ingresos7Dias[6 - diffDias] += (pedido.total || 0);
      }
    });

    this.ingresosHoy = sumaHoy;
    this.pedidosConcretados = concretados;
    this.gananciaNeta = sumaHoy * 0.65;
    this.ticketPromedio = concretados > 0 ? sumaHoy / concretados : 0;
    this.graficoData = ingresos7Dias;
    this.graficoLabels = labels7Dias;

    // Solo creamos el gráfico si estamos en la vista correcta y ya se pintó el HTML
    if (this.vistaActual === 'caja') {
      setTimeout(() => this.crearGrafico(), 100);
    }
  }

  // ==========================================
  // 🏆 MOTOR 2: RANKING DE MOZOS
  // ==========================================
  calcularRanking() {
    const ahora = new Date();
    let fechaInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()); // Por defecto: HOY

    if (this.filtroTiempo === 'semana') {
      fechaInicio.setDate(ahora.getDate() - 7);
    } else if (this.filtroTiempo === 'quincena') {
      fechaInicio.setDate(ahora.getDate() - 15);
    } else if (this.filtroTiempo === 'mes') {
      fechaInicio = new Date(ahora.getFullYear(), ahora.getMonth(), 1); // Día 1 de este mes
    }

    const tiempoInicio = fechaInicio.getTime();
    const mapaMozos: { [email: string]: any } = {};

    this.todosLosPedidosPagados.forEach(pedido => {
      const tiempoPedido = pedido['fecha'].toDate().getTime();
      
      // Solo tomamos los pedidos dentro del rango de tiempo elegido
      if (tiempoPedido >= tiempoInicio) {
        const email = pedido.mozoEmail || 'admin@elruedo.com';
        const nombre = pedido.mozoNombre || 'Admin';
        const total = pedido.total || 0;

        if (!mapaMozos[email]) {
          mapaMozos[email] = {
            email: email,
            nombre: nombre,
            inicial: nombre.charAt(0).toUpperCase(),
            totalVendido: 0,
            mesas: 0
          };
        }
        mapaMozos[email].totalVendido += total;
        mapaMozos[email].mesas += 1;
      }
    });

    // Convertimos el mapa en array y ordenamos del que vendió más al que vendió menos
    const arrayMozos = Object.values(mapaMozos).sort((a, b) => b.totalVendido - a.totalVendido);

    if (arrayMozos.length > 0) {
      this.topMozo = arrayMozos[0];          // El Rey 👑
      this.rankingMozos = arrayMozos.slice(1); // El resto del equipo
    } else {
      this.topMozo = null;
      this.rankingMozos = [];
    }
  }

  // 👇 FUNCIÓN AL TOCAR LOS BOTONES DE TIEMPO 👇
  cambiarFiltroTiempo(nuevoFiltro: 'hoy' | 'semana' | 'quincena' | 'mes') {
    this.filtroTiempo = nuevoFiltro;
    this.calcularRanking(); // Recalcula al instante
  }

  cambiarVista(event: any) {
    this.vistaActual = event.detail.value;
    if (this.vistaActual === 'caja') {
      setTimeout(() => this.crearGrafico(), 50);
    }
  }

  crearGrafico() {
    if (!this.lineChart || !this.lineChart.nativeElement) return;
    if (this.chart) this.chart.destroy(); 
    
    this.chart = new Chart(this.lineChart.nativeElement, {
      type: 'line',
      data: {
        labels: this.graficoLabels,
        datasets: [{
          label: 'Ingresos S/',
          data: this.graficoData,
          borderColor: '#d4af37',
          backgroundColor: 'rgba(212, 175, 55, 0.2)',
          tension: 0.4, 
          fill: true,
          pointBackgroundColor: '#d4af37',
          borderWidth: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(212, 175, 55, 0.95)',
            titleColor: '#000',
            bodyColor: '#000',
            bodyFont: { weight: 'bold', size: 14 }
          }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#222' }, ticks: { color: '#888' } },
          x: { grid: { display: false }, ticks: { color: '#888' } }
        }
      }
    });
  }

  async handleLogout() {
    try {
      if (this.unsubscribeDashboard) this.unsubscribeDashboard();
      await this.orderService.cerrarSesion();
      this.router.navigate(['/login'], { replaceUrl: true });
    } catch (error) {
      console.error(error);
    }
  }

  // 👇 VIAJE PREMIUM CORREGIDO: Redirige a la puerta VIP sin la barra inferior
  verDetalleMozo(email: string) {
    if (!email) return;
    this.router.navigate(['/admin-reporte'], { queryParams: { filterEmail: email } });
  }
  
}