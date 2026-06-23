import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController, NavController } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';
import { db, auth } from '../firebaseConfig';
import { collection, query, where, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { OrderService } from '../services/order.service';
import { signOut } from 'firebase/auth';

@Component({
  selector: 'app-waiter-stats',
  templateUrl: './waiter-stats.page.html',
  styleUrls: ['./waiter-stats.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class WaiterStatsPage implements OnInit, OnDestroy {
  filterEmail: string = '';
  isFromAdmin: boolean = false;

 // Así debe quedar:
pedidosAgrupados: { title: string, data: any[], totalDia: number }[] = [];
  totalDinero: number = 0;
  totalPedidos: number = 0;
  pedidosHoy: number = 0;
  platoEstrella: string = 'Calculando...';

  // 👇 Guardaremos la suscripción aquí
  private unsubscribeStats: any = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private navCtrl: NavController,
    public orderService: OrderService,
    private alertController: AlertController
  ) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.filterEmail = params['filterEmail'] || this.orderService.userData?.email;
      this.isFromAdmin = !!params['filterEmail'];
      this.cargarDatosReales();
    });
  }

  // 👇 Si el usuario cambia de pestaña, también cortamos la llamada
  ngOnDestroy() {
    if (this.unsubscribeStats) {
      this.unsubscribeStats();
    }
  }

  cargarDatosReales() {
    if (!this.filterEmail) return;

    // Si había una conexión previa, la cortamos antes de crear una nueva
    if (this.unsubscribeStats) this.unsubscribeStats();

    const q = query(collection(db, "pedidos"), where("mozoEmail", "==", this.filterEmail));

    // 👇 Guardamos la conexión
    this.unsubscribeStats = onSnapshot(q, (snapshot) => {
      const lista: any[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      lista.sort((a, b) => {
        if (!a.fecha || !b.fecha) return 0;
        return b.fecha.toDate().getTime() - a.fecha.toDate().getTime();
      });

      // 👇 AHORA NUESTRO GRUPO TAMBIÉN GUARDA EL TOTAL DEL DÍA 👇
      const grupos: { [key: string]: { data: any[], totalDia: number } } = {};
      const hoy = new Date();
      const ayer = new Date();
      ayer.setDate(hoy.getDate() - 1);

      const diasSemana = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
      const mesesAnio = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SET', 'OCT', 'NOV', 'DIC'];

      let conteoPlatos: { [key: string]: number } = {};
      let atendidosHoy = 0;

      lista.forEach(pedido => {
        if (!pedido.fecha) return;
        const fechaPedido = pedido.fecha.toDate();

        let tituloSeccion = '';
        if (fechaPedido.toDateString() === hoy.toDateString()) {
          tituloSeccion = 'HOY';
          atendidosHoy++;
        } else if (fechaPedido.toDateString() === ayer.toDateString()) {
          tituloSeccion = 'AYER';
        } else {
          tituloSeccion = `${diasSemana[fechaPedido.getDay()]} ${fechaPedido.getDate()} ${mesesAnio[fechaPedido.getMonth()]}`;
        }

        // Si el día no existe, lo creamos
        if (!grupos[tituloSeccion]) grupos[tituloSeccion] = { data: [], totalDia: 0 };
        
        // Agregamos el pedido y sumamos el dinero a ese día
        grupos[tituloSeccion].data.push(pedido);
        grupos[tituloSeccion].totalDia += (pedido.total || 0);

        if (pedido.items) {
          pedido.items.forEach((item: any) => {
            conteoPlatos[item.nombre] = (conteoPlatos[item.nombre] || 0) + item.cant;
          });
        }
      });

      let maxCant = 0;
      let topPlato = 'Sin ventas aún';
      Object.keys(conteoPlatos).forEach(nombre => {
        if (conteoPlatos[nombre] > maxCant) {
          maxCant = conteoPlatos[nombre];
          topPlato = nombre;
        }
      });

      // Convertimos los grupos para el HTML
      this.pedidosAgrupados = Object.keys(grupos).map(key => ({
        title: key,
        data: grupos[key].data,
        totalDia: grupos[key].totalDia // 👈 Pasamos el total del día al HTML
      }));

      this.totalPedidos = lista.length;
      this.pedidosHoy = atendidosHoy;
      this.platoEstrella = topPlato;
      this.totalDinero = lista.reduce((acc, curr) => acc + (curr.total || 0), 0);
    }, (error) => {
      if (error.code !== 'permission-denied') console.error(error);
    });
  }

  async handleLogout() {
    try {
      if (this.unsubscribeStats) {
        this.unsubscribeStats();
        this.unsubscribeStats = null;
      }
      
      // 👇 Usamos el servicio maestro para cerrar todo ordenadamente
      await this.orderService.cerrarSesion();
      this.router.navigate(['/login'], { replaceUrl: true });
    } catch (error) {
      console.log(error);
    }
  }

  goBack() {
    this.navCtrl.back();
  }

  async eliminarVentaDelMozo(idPedido: string, numeroMesa: string) {
    const alert = await this.alertController.create({
      header: '🗑️ Eliminar Venta',
      message: `¿Estás seguro de anular el cobro de la Mesa ${numeroMesa}? El dinero se restará de la caja.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'SÍ, ELIMINAR',
          role: 'destructive',
          handler: async () => {
            try {
              await deleteDoc(doc(db, "pedidos", idPedido));
            } catch (error) {
              this.mostrarAlerta("Error", "No se pudo eliminar la venta.");
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async mostrarAlerta(header: string, message: string) {
    const alert = await this.alertController.create({ header, message, buttons: ['OK'] });
    await alert.present();
  }
}