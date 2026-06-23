import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
// 👇 Importamos ToastController
import { IonicModule, ToastController } from '@ionic/angular'; 
import { Router } from '@angular/router';
import { db } from '../firebaseConfig';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy } from 'firebase/firestore';
import { OrderService } from '../services/order.service';

@Component({
  selector: 'app-cocina',
  templateUrl: './cocina.page.html',
  styleUrls: ['./cocina.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class CocinaPage implements OnInit, OnDestroy {
  pedidos: any[] = [];
  
  private unsubscribeCocina: any = null;
  private timerInterval: any = null;

  constructor(
    public orderService: OrderService, 
    private router: Router,
    // 👇 Inyectamos el ToastController
    private toastController: ToastController 
  ) { }

  get cocineroNombre(): string {
    return this.orderService.userData?.nombre || 'Cocinero';
  }

  get inicialUsuario(): string {
    return this.cocineroNombre.trim().charAt(0).toUpperCase();
  }

  ngOnInit() {
    const q = query(
      collection(db, "pedidos"),
      where("estado", "==", "pendiente"),
      orderBy("fecha", "asc")
    );

    this.unsubscribeCocina = onSnapshot(q, (snapshot) => {
      this.pedidos = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          minutosEspera: this.calcularMinutos(data['fecha'])
        };
      });
    }, (error) => {
      if (error.code !== 'permission-denied') console.error(error);
    });

    this.timerInterval = setInterval(() => {
      this.pedidos = this.pedidos.map(p => ({
        ...p,
        minutosEspera: this.calcularMinutos(p.fecha)
      }));
    }, 60000);
  }

  ngOnDestroy() {
    if (this.unsubscribeCocina) this.unsubscribeCocina();
    if (this.timerInterval) clearInterval(this.timerInterval);
  }

  private calcularMinutos(fechaFirestore: any): number {
    if (!fechaFirestore) return 0;
    const ahora = new Date().getTime();
    const tiempoPedido = fechaFirestore.toDate().getTime();
    return Math.floor((ahora - tiempoPedido) / 60000);
  }

  // 👇 Lógica que dispara la notificación cuando se presiona el botón
  async marcarListo(pedido: any) {
    try {
      // 1. Lo actualiza en Firebase (esto avisa automáticamente al mozo)
      await updateDoc(doc(db, "pedidos", pedido.id), { estado: "listo" });
      
      // 2. Muestra la notificación en la pantalla de la cocina
      this.mostrarNotificacion(`✅ MESA ${pedido.mesa} LISTA. Notificando a ${pedido.mozoNombre}...`);
      
    } catch (e) {
      console.error("Error al marcar como listo:", e);
    }
  }

  // 👇 El diseño de la notificación flotante de Ionic
  async mostrarNotificacion(mensaje: string) {
    const toast = await this.toastController.create({
      message: mensaje,
      duration: 3000, // Desaparece en 3 segundos
      position: 'top', // Aparece desde arriba
      color: 'success', // Color verde
      cssClass: 'toast-cocina-premium', // Clase para darle estilo si deseas en el SCSS
      icon: 'restaurant-outline'
    });
    await toast.present();
  }

  async salir() {
    await this.orderService.cerrarSesion();
    this.router.navigate(['/login'], { replaceUrl: true });
  }
}