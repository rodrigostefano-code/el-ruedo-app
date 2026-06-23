import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ActionSheetController } from '@ionic/angular';
import { OrderService } from '../services/order.service'; 
import { Router } from '@angular/router';

@Component({
  selector: 'app-tables',
  templateUrl: './tables.page.html',
  styleUrls: ['./tables.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class TablesPage implements OnInit {
  nivelActual: 1 | 2 = 1;
  pedidosActivos: any[] = [];
  mesasMostrar: any[] = []; 
  
  isModalOpen = false;
  mesaSeleccionada: any = null;
  
  isQrModalOpen = false;
  metodoPagoActual = '';
  
  mesasBase = [
    { numero: 1, nivel: 1 }, { numero: 2, nivel: 1 }, { numero: 3, nivel: 1 }, { numero: 4, nivel: 1 },
    { numero: 5, nivel: 1 }, { numero: 6, nivel: 1 }, { numero: 7, nivel: 1 }, { numero: 8, nivel: 1 },
    { numero: 9, nivel: 1 }, { numero: 10, nivel: 1 },
    { numero: 11, nivel: 2 }, { numero: 12, nivel: 2 }, { numero: 13, nivel: 2 }, { numero: 14, nivel: 2 },
    { numero: 15, nivel: 2 }, { numero: 16, nivel: 2 }, { numero: 17, nivel: 2 }, { numero: 18, nivel: 2 },
    { numero: 19, nivel: 2 }, { numero: 20, nivel: 2 }
  ];

  constructor(
    public orderService: OrderService, 
    private router: Router,
    private actionSheetCtrl: ActionSheetController 
  ) { }

  // 👇 1. LA MAGIA DEFINITIVA: Usamos Getters dinámicos en vez de variables estáticas 👇
  get mozoNombre(): string {
    return this.orderService.userData?.nombre || 'Personal';
  }

  get inicialUsuario(): string {
    // Esto garantiza 100% que SOLO se tome 1 letra, sea quien sea el usuario.
    return this.mozoNombre.trim().charAt(0).toUpperCase();
  }

  ngOnInit() {
    // Ya no asignamos el nombre aquí, dejamos que los Getters de arriba hagan el trabajo en vivo.

    this.orderService.orders$.subscribe(pedidos => {
      this.pedidosActivos = pedidos;
      this.actualizarMesas(); 
      
      if (this.isModalOpen && this.mesaSeleccionada) {
        const actualizado = pedidos.find(p => String(p.mesa) === String(this.mesaSeleccionada.numero));
        if (actualizado) {
          this.mesaSeleccionada = { ...this.mesaSeleccionada, pedidoDetalle: actualizado };
        } else {
          this.isModalOpen = false; 
        }
      }
    });
  }
  
  cambiarNivel(nivel: 1 | 2) {
    this.nivelActual = nivel;
    this.actualizarMesas();
  }

  actualizarMesas() {
    this.mesasMostrar = this.mesasBase
      .filter(m => m.nivel === this.nivelActual)
      .map(m => {
        const pedido = this.pedidosActivos.find(p => String(p.mesa) === String(m.numero));
        return {
          ...m,
          ocupada: !!pedido,
          mozo: pedido ? (pedido.mozoNombre || 'Asignado') : null,
          pedidoDetalle: pedido || null 
        };
      });
  }

  irAMesa(mesa: any) {
    if (mesa.ocupada && mesa.pedidoDetalle) {
      this.mesaSeleccionada = mesa;
      this.isModalOpen = true;
    } else {
      this.router.navigate(['/mozo-tabs/carta'], { 
        queryParams: { mesa: mesa.numero, nivel: mesa.nivel } 
      });
    }
  }

  modificarPedidoMozo() {
    if (!this.mesaSeleccionada) return;
    this.isModalOpen = false;
    setTimeout(() => {
      this.router.navigate(['/mozo-tabs/carta'], { 
        queryParams: { mesa: this.mesaSeleccionada.numero, nivel: this.mesaSeleccionada.nivel } 
      });
    }, 300);
  }

  async cobrarPedidoMesaFast() {
    if (!this.mesaSeleccionada) return;
    this.isModalOpen = false;

    setTimeout(async () => {
      const actionSheet = await this.actionSheetCtrl.create({
        header: `COBRAR MESA ${this.mesaSeleccionada.numero}`,
        subHeader: `TOTAL A CANCELAR: S/ ${this.mesaSeleccionada.pedidoDetalle.total.toFixed(2)}`,
        cssClass: 'premium-pago-sheet',
        buttons: [
          {
            text: '💵 Pago en EFECTIVO',
            handler: () => this.procesarPagoFast('Efectivo')
          },
          {
            text: '📱 Pago con YAPE / PLIN',
            handler: () => {
              this.metodoPagoActual = 'Yape / Plin';
              this.isQrModalOpen = true; 
            }
          },
          {
            text: '💳 Pago con TARJETA (POS)',
            handler: () => this.procesarPagoFast('Tarjeta')
          },
          {
            text: 'CANCELAR',
            role: 'cancel'
          }
        ]
      });
      await actionSheet.present();
    }, 300);
  }

  confirmarPagoQr() {
    this.isQrModalOpen = false; 
    this.procesarPagoFast(this.metodoPagoActual); 
  }

  private async procesarPagoFast(metodo: string) {
    await this.orderService.cobrarPedido(this.mesaSeleccionada.numero, metodo);
  }
}