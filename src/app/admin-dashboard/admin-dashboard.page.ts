import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common'; // <-- Necesario para el *ngIf
import { IonicModule } from '@ionic/angular';   // <-- Necesario para <ion-icon> y <ion-content>
import { Router } from '@angular/router';
import { auth, db } from '../firebaseConfig'; 
import { collection, query, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import Chart from 'chart.js/auto';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.page.html',
  styleUrls: ['./admin-dashboard.page.scss'],
  standalone: true,                      // <-- Le decimos que es Standalone
  imports: [IonicModule, CommonModule]   // <-- Le pasamos los poderes de Ionic y Angular
})
export class AdminDashboardPage implements OnInit, OnDestroy {
  @ViewChild('lineChart') lineChart!: ElementRef;
  chart: any;

  loading = true;
  ingresosHoy = 0;
  mesasActivas = 0;
  pedidosConcretados = 0;
  
  graficoData: number[] = [0, 0, 0, 0, 0, 0, 0];
  graficoLabels: string[] = ['', '', '', '', '', '', ''];

  private unsubscribeSnapshot: any;

  constructor(private router: Router) {}

  get gananciaNeta() {
    return this.ingresosHoy * 0.65;
  }

  get ticketPromedio() {
    return this.pedidosConcretados > 0 ? this.ingresosHoy / this.pedidosConcretados : 0;
  }

  ngOnInit() {
    const qPedidos = query(collection(db, "pedidos"));
    
    this.unsubscribeSnapshot = onSnapshot(qPedidos, (snapshot: any) => {
      const ahora = new Date();
      const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
      
      const diasSemana = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
      const ingresos7Dias = [0, 0, 0, 0, 0, 0, 0];
      const labels7Dias = ['', '', '', '', '', '', ''];
      
      for (let i = 6; i >= 0; i--) {
          const d = new Date(ahora);
          d.setDate(ahora.getDate() - i);
          labels7Dias[6 - i] = diasSemana[d.getDay()];
      }

      let sumaHoy = 0;
      let contadorActivas = 0;
      let concretados = 0;
      
      snapshot.forEach((doc: any) => {
        const pedido = doc.data();
        if (!pedido['fecha']) return; 
        
        const fechaPedido = pedido['fecha'].toDate();
        const tiempoPedido = fechaPedido.getTime();
        
        if (tiempoPedido >= inicioHoy) {
          if (pedido['estado'] === 'pagado') {
            sumaHoy += (pedido['total'] || 0);
            concretados++;
          } else if (pedido['estado'] === 'pendiente' || pedido['estado'] === 'listo') {
            contadorActivas++;
          }
        }

        if (pedido['estado'] === 'pagado') {
            const fechaPedidoLimpia = new Date(fechaPedido.getFullYear(), fechaPedido.getMonth(), fechaPedido.getDate()).getTime();
            const hoyLimpio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
            
            const diffDias = Math.floor((hoyLimpio - fechaPedidoLimpia) / (1000 * 3600 * 24));
            
            if (diffDias >= 0 && diffDias <= 6) {
                ingresos7Dias[6 - diffDias] += (pedido['total'] || 0);
            }
        }
      });
      
      this.ingresosHoy = sumaHoy;
      this.mesasActivas = contadorActivas;
      this.pedidosConcretados = concretados;
      this.graficoData = ingresos7Dias;
      this.graficoLabels = labels7Dias;
      this.loading = false;

      setTimeout(() => this.crearGrafico(), 100);
    });
  }

  crearGrafico() {
    if (this.chart) {
      this.chart.destroy(); 
    }
    
    if (this.lineChart && this.lineChart.nativeElement) {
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
            y: {
              beginAtZero: true,
              grid: { color: '#222' },
              ticks: { color: '#888' }
            },
            x: {
              grid: { display: false },
              ticks: { color: '#888' }
            }
          }
        }
      });
    }
  }

  async handleLogout() {
    try {
      await signOut(auth);
      this.router.navigate(['/login']);
    } catch (error) {
      console.log("Error al salir", error);
    }
  }

  ngOnDestroy() {
    if (this.unsubscribeSnapshot) {
      this.unsubscribeSnapshot();
    }
  }
}