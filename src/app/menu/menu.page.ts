import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController, NavController } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';
import { db } from '../firebaseConfig';
import { collection, query, onSnapshot, doc, setDoc, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { OrderService } from '../services/order.service'; 

@Component({
  selector: 'app-menu',
  templateUrl: './menu.page.html',
  styleUrls: ['./menu.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class MenuPage implements OnInit, OnDestroy {
  mozoNombre: string = '';
  tableNumber: string = 'General';
  nivelActual: number = 1;

  productosNube: any[] = [];
  categoriasDinamicas: string[] = ['TODOS'];
  categoriaActual: string = 'TODOS';
  busqueda: string = '';
  carrito: any[] = [];
  nota: string = '';
  pedidoIdExistente: string | null = null; 

  // 👇 NUEVA VARIABLE PARA GUARDAR TODOS LOS PEDIDOS EN MEMORIA
  todosLosPedidos: any[] = [];

  carritoVisible = false; 
  ticketVisible = false;
  modalPagoVisible = false;
  qrVisible = false;

  private unsubscribeCarta: any = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private alertController: AlertController,
    public orderService: OrderService,
    private navCtrl: NavController
  ) {}

  ngOnInit() {
    this.mozoNombre = this.orderService.userData?.nombre || 'Mozo';
    
    // 1. CARGAMOS LA CARTA DE FIREBASE
    const q = query(collection(db, "carta"));
    this.unsubscribeCarta = onSnapshot(q, (snapshot) => {
      const lista: any[] = [];
      const cats = new Set<string>();
      
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data['disponible'] !== false) {
          lista.push({ id: doc.id, ...data });
          if (data['cat']) cats.add(data['cat']);
        }
      });
      
      this.productosNube = lista;
      this.categoriasDinamicas = ['TODOS', ...Array.from(cats).sort()];
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Error carta:", error);
    });

    // 2. ESCUCHAMOS TODOS LOS PEDIDOS ACTIVOS EN TIEMPO REAL
    this.orderService.orders$.subscribe(pedidos => {
      this.todosLosPedidos = pedidos;
      this.sincronizarCarritoConMesa();
    });

    // 3. ESCUCHAMOS POR DÓNDE ENTRÓ EL MOZO A ESTA PANTALLA
    this.route.queryParams.subscribe(params => {
      if (params['mesa']) {
        // Entró haciendo clic en una mesa
        this.tableNumber = params['mesa'];
        this.nivelActual = params['nivel'] || 1;
      } else {
        // 👇 SOLUCIÓN: Entró desde la pestaña inferior "Carta". Reseteamos a modo catálogo.
        this.tableNumber = 'General';
        this.nivelActual = 1;
      }
      this.sincronizarCarritoConMesa();
    });
  }

  // 👇 LA MAGIA QUE ARREGLA EL PROBLEMA 👇
  sincronizarCarritoConMesa() {
    // Si estamos en modo General (pestaña inferior), bloqueamos y vaciamos el carrito
    if (this.tableNumber === 'General' || this.tableNumber === '?') {
      this.pedidoIdExistente = null;
      this.carrito = [];
      this.nota = '';
      this.carritoVisible = false;
      return;
    }

    // Si entramos a una Mesa específica, buscamos su pedido
    const pedidoExistente = this.todosLosPedidos.find(p => String(p.mesa) === String(this.tableNumber));
    
    if (pedidoExistente) {
      this.pedidoIdExistente = pedidoExistente.id;
      this.carrito = pedidoExistente.items ? [...pedidoExistente.items] : [];
      this.nota = pedidoExistente.nota || '';
    } else {
      // Si la mesa está vacía, aseguramos que la memoria de la carta anterior se borre
      if (this.pedidoIdExistente) {
        this.pedidoIdExistente = null;
        this.carrito = [];
        this.nota = '';
        this.carritoVisible = false;
      }
    }
  }

  ngOnDestroy() {
    if (this.unsubscribeCarta) this.unsubscribeCarta();
  }

  get productosAMostrar() {
    return this.productosNube.filter(p => {
      const coincideCat = this.categoriaActual === 'TODOS' || p.cat === this.categoriaActual;
      const coincideBusq = p.nombre.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideCat && coincideBusq;
    });
  }

  get cantidadTotalCarrito() { 
    return this.carrito.reduce((sum, item) => sum + item.cant, 0); 
  }

  get total() { 
    return this.carrito.reduce((sum, item) => {
      const precioNumerico = parseFloat(item.precio) || 0;
      return sum + (precioNumerico * item.cant);
    }, 0); 
  }

  agregarAlCarrito(producto: any) {
    if (this.tableNumber === 'General' || this.tableNumber === '?') {
      this.mostrarAlerta("Modo Visualización 🍽️", "Ve a Mesas para seleccionar una antes de pedir.");
      return;
    }
    
    const index = this.carrito.findIndex(item => item.id === producto.id);
    if (index !== -1) {
      const nuevoCarrito = [...this.carrito];
      nuevoCarrito[index] = { ...nuevoCarrito[index], cant: nuevoCarrito[index].cant + 1 };
      this.carrito = nuevoCarrito;
    } else {
      this.carrito = [...this.carrito, { ...producto, cant: 1 }];
    }

    this.autoGuardarSiExiste();
  }

  modificarCantidad(id: string, delta: number) {
    const index = this.carrito.findIndex(i => i.id === id);
    if (index !== -1) {
      const nuevoCarrito = [...this.carrito];
      const nuevaCant = nuevoCarrito[index].cant + delta;
      
      if (nuevaCant <= 0) {
        this.eliminarDelCarrito(id);
      } else {
        nuevoCarrito[index] = { ...nuevoCarrito[index], cant: nuevaCant };
        this.carrito = nuevoCarrito; 
        this.autoGuardarSiExiste();
      }
    }
  }

  eliminarDelCarrito(id: string) {
    this.carrito = this.carrito.filter(item => item.id !== id);
    this.autoGuardarSiExiste();
    if (this.carrito.length === 0) this.carritoVisible = false;
  }

  async autoGuardarSiExiste() {
    if (this.pedidoIdExistente) {
      try {
        await updateDoc(doc(db, "pedidos", this.pedidoIdExistente), {
          items: this.carrito,
          total: this.total
        });
      } catch (error) {
        console.error("Error auto-guardando:", error);
      }
    }
  }

  async enviarPedido() {
    if (this.carrito.length === 0) return;

    const mozo = this.orderService.userData;
    const datosPedido = {
      mesa: String(this.tableNumber),
      piso: this.nivelActual,
      items: this.carrito,
      total: this.total,
      estado: "pendiente",
      nota: this.nota.trim(),
      mozoEmail: mozo?.email || 'admin@elruedo.com',
      mozoNombre: mozo?.nombre || 'Admin',
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      fecha: serverTimestamp(),
    };

    try {
      if (this.pedidoIdExistente) {
        await setDoc(doc(db, "pedidos", this.pedidoIdExistente), datosPedido);
      } else {
        await addDoc(collection(db, "pedidos"), datosPedido);
      }
      this.carritoVisible = false; 
      
      // Mostrar alerta diferente si es nuevo o actualizado
      this.mostrarAlerta("Éxito", this.pedidoIdExistente ? "¡Pedido Actualizado!" : "¡Pedido enviado a cocina!");
      this.volver();
    } catch (e) {
      this.mostrarAlerta("Error", "No se pudo enviar el pedido.");
    }
  }

  async anularPedido() {
    const alert = await this.alertController.create({
      header: 'Anular Pedido',
      message: '¿Estás seguro de anular este pedido por completo?',
      buttons: [
        { text: 'No', role: 'cancel' },
        { 
          text: 'SÍ, ANULAR', 
          role: 'destructive',
          handler: async () => {
            if (this.pedidoIdExistente) {
              await this.orderService.anularPedido(this.tableNumber);
            }
            this.carrito = []; 
            this.nota = '';
            this.carritoVisible = false;
            this.volver();
          }
        }
      ]
    });
    await alert.present();
  }

  abrirModalPago() {
    if (!this.pedidoIdExistente) {
      this.mostrarAlerta("Atención", "Debes ENVIAR el pedido a cocina antes de cobrarlo.");
      return;
    }
    this.carritoVisible = false; 
    this.modalPagoVisible = true; 
  }

  async procesarPago(metodo: string) {
    await this.orderService.cobrarPedido(this.tableNumber, metodo);
    this.modalPagoVisible = false;
    this.qrVisible = false;
    this.volver();
  }

  async mostrarAlerta(header: string, message: string) {
    const alert = await this.alertController.create({ header, message, buttons: ['OK'] });
    await alert.present();
  }

  volver() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.navCtrl.back();
  }
}