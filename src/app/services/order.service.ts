import { Injectable } from '@angular/core';
import { auth, db } from '../firebaseConfig';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, query, where, onSnapshot, doc, getDoc, writeBatch, increment } from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
// 👇 1. IMPORTAMOS EL CONTROLADOR DE NOTIFICACIONES DE IONIC
import { ToastController } from '@ionic/angular';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private ordersSubject = new BehaviorSubject<any[]>([]);
  orders$ = this.ordersSubject.asObservable();

  userData: { nombre: string, email: string, rol?: string } | null = null;
  private unsubscribePedidos: any = null;

  // 👇 2. INYECTAMOS EL TOASTCONTROLLER EN EL CONSTRUCTOR
  constructor(private toastController: ToastController) {
    this.iniciarEscucha();
  }

  private iniciarEscucha() {
    onAuthStateChanged(auth, async (user) => {
      if (user && user.email) {
        const userDoc = await getDoc(doc(db, "usuarios", user.email));
        if (userDoc.exists()) {
          this.userData = { 
            email: user.email, 
            nombre: userDoc.data()['nombre'], 
            rol: userDoc.data()['rol'] 
          };
        }

        const q = query(collection(db, "pedidos"), where("estado", "in", ["pendiente", "listo"]));
        
        this.unsubscribePedidos = onSnapshot(q, (snapshot) => {
          
          // 👇 3. LA MAGIA DE LAS NOTIFICACIONES: ESCUCHAMOS CAMBIOS ESPECÍFICOS 👇
          snapshot.docChanges().forEach((change) => {
            if (change.type === "modified") {
              const data = change.doc.data();
              // Si el estado cambió a "listo" Y el pedido le pertenece a este mozo exacto
              if (data['estado'] === 'listo' && data['mozoEmail'] === this.userData?.email) {
                this.lanzarNotificacionMozo(`🔔 ¡MESA ${data['mesa']} LISTA! A recoger en cocina.`);
              }
            }
          });

          // 4. Actualizamos la lista normal para la pantalla
          const lista = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          this.ordersSubject.next(lista);
          
        }, (error) => {
          if (error.code !== 'permission-denied') console.error("Error pedidos:", error);
        });
      } else {
        this.limpiarMemoria();
      }
    });
  }

  // 👇 5. LA FUNCIÓN QUE DIBUJA LA NOTIFICACIÓN EN LA PANTALLA DEL MOZO 👇
  async lanzarNotificacionMozo(mensaje: string) {
    const toast = await this.toastController.create({
      message: mensaje,
      duration: 5000, // Se queda 5 segundos en pantalla
      position: 'top',
      color: 'success', // Color verde llamativo
      icon: 'restaurant-outline',
      cssClass: 'toast-mozo-premium'
    });
    await toast.present();
  }

  getInicialUsuario(): string {
    if (!this.userData?.nombre) return '?';
    return this.userData.nombre.charAt(0).toUpperCase();
  }

  async cerrarSesion() {
    this.limpiarMemoria();
    await signOut(auth);
  }

  private limpiarMemoria() {
    this.userData = null;
    this.ordersSubject.next([]);
    if (this.unsubscribePedidos) {
      this.unsubscribePedidos();
      this.unsubscribePedidos = null;
    }
  }

  async cobrarPedido(tableNumber: string | number, metodoPago: string = "Efectivo") {
    try {
      const pedidosActuales = this.ordersSubject.getValue();
      const pedidoMesa = pedidosActuales.find(o => String(o.mesa) === String(tableNumber));
      if (!pedidoMesa) return;

      const batch = writeBatch(db);
      const pedidoRef = doc(db, "pedidos", pedidoMesa.id);
      batch.update(pedidoRef, { estado: "pagado", metodoPago: metodoPago });

      if (pedidoMesa.items) {
        for (const item of pedidoMesa.items) {
          const platoRef = doc(db, "carta", item.id);
          const platoSnap = await getDoc(platoRef);

          if (platoSnap.exists()) {
            const platoData = platoSnap.data();
            if (platoData['receta']) {
              const receta = platoData['receta']; 
              Object.keys(receta).forEach((insumoId) => {
                const cantidadTotalARestar = receta[insumoId] * item.cant;
                const inventarioRef = doc(db, "inventario", insumoId);
                batch.update(inventarioRef, {
                  stock_actual: increment(-cantidadTotalARestar)
                });
              });
            }
          }
        }
      }
      await batch.commit();
    } catch (error) {
      console.error("Error crítico al cobrar:", error);
    }
  }

  async anularPedido(tableNumber: string | number) {
    try {
      const pedidosActuales = this.ordersSubject.getValue();
      const pedidoMesa = pedidosActuales.find(o => String(o.mesa) === String(tableNumber));
      if (!pedidoMesa) return;
      
      const batch = writeBatch(db);
      batch.delete(doc(db, "pedidos", pedidoMesa.id));
      await batch.commit();
    } catch (error) {
      console.error("Error al anular mesa:", error);
    }
  }
}