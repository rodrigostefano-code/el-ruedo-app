import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController } from '@ionic/angular';
import { db } from '../firebaseConfig'; 
import { collection, query, onSnapshot, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { FilterPipe } from '../pipes/filter-pipe'; 

// 👇 1. Importamos los íconos de esta pantalla
import { addIcons } from 'ionicons';
import { arrowBack, closeCircle, cameraOutline } from 'ionicons/icons';

@Component({
  selector: 'app-admin-menu-editor',
  templateUrl: './admin-menu-editor.page.html',
  styleUrls: ['./admin-menu-editor.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, FilterPipe]
})
export class AdminMenuEditorPage implements OnInit, OnDestroy {
  productos: any[] = [];
  busqueda: string = '';
  
  campanaNombre: string = '';
  campanaPorcentaje: number = 0; 
  campanaCategoria: string = 'TODAS'; 

  categoriasDisponibles: string[] = [];
  categoriaSeleccionada: string = '';
  nuevaCategoria: string = '';

  isModalOpen = false;
  editandoId: string | null = null;
  nombrePlato = '';
  precioPlato: number | null = null;
  
  imagenPreview: string | null = null; 
  guardando = false; 

  private unsubscribeCarta: any = null;

  constructor(private alertController: AlertController) { 
    // 👇 2. Inyectamos los íconos para Android aquí adentro
    addIcons({ arrowBack, closeCircle, cameraOutline });
  }

  ngOnInit() {
    this.cargarProductos();
  }

  ngOnDestroy() {
    if (this.unsubscribeCarta) {
      this.unsubscribeCarta();
    }
  }

  cargarProductos() {
    const q = query(collection(db, "carta"));
    this.unsubscribeCarta = onSnapshot(q, (snapshot) => {
      const lista: any[] = [];
      const cats = new Set<string>(); 

      snapshot.forEach((doc) => {
        const datos = doc.data();
        lista.push({ id: doc.id, ...datos });
        
        if (datos['cat']) cats.add(datos['cat'].toUpperCase());
      });

      lista.sort((a, b) => {
        const catA = (a.cat || '').toString().toLowerCase();
        const catB = (b.cat || '').toString().toLowerCase();
        return catA.localeCompare(catB);
      });

      this.productos = lista;
      this.categoriasDisponibles = Array.from(cats).sort(); 
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Error carta:", error);
    });
  }

  cargarCampanaRapida(nombre: string, descuento: number) {
    this.campanaNombre = nombre;
    this.campanaPorcentaje = descuento;
  }

  limpiarCampana() {
    this.campanaNombre = '';
    this.campanaPorcentaje = 0; 
    this.campanaCategoria = 'TODAS';
  }

  manejarCampana(accion: string) {
    console.log(`Ejecutando: ${accion} | Nombre: ${this.campanaNombre} | Dscto: ${this.campanaPorcentaje}% | Categoría: ${this.campanaCategoria}`);
  }

  abrirModalNuevo() {
    this.editandoId = null;
    this.nombrePlato = '';
    this.precioPlato = null;
    
    this.categoriaSeleccionada = this.categoriasDisponibles.length > 0 ? this.categoriasDisponibles[0] : 'NUEVA';
    this.nuevaCategoria = '';
    
    this.imagenPreview = null;
    this.isModalOpen = true;
  }

  editarProducto(item: any) {
    this.editandoId = item.id;
    this.nombrePlato = item.nombre;
    this.precioPlato = item.precio;
    
    const catActual = item.cat ? item.cat.toUpperCase() : 'OTROS';
    if (this.categoriasDisponibles.includes(catActual)) {
      this.categoriaSeleccionada = catActual;
      this.nuevaCategoria = '';
    } else {
      this.categoriaSeleccionada = 'NUEVA';
      this.nuevaCategoria = catActual;
    }

    this.imagenPreview = item.imagenUrl || null;
    this.isModalOpen = true;
  }

  cerrarModal() {
    this.isModalOpen = false;
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 800000) { 
        this.mostrarAlerta("Foto muy pesada", "Por favor elige una imagen que pese menos de 1MB.");
        return;
      }

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.imagenPreview = e.target.result; 
      };
      reader.readAsDataURL(file);
    }
  }

  async guardarProducto() {
    if (!this.nombrePlato || !this.precioPlato) {
      this.mostrarAlerta("Error", "Falta nombre o precio.");
      return;
    }

    this.guardando = true; 
    try {
        const datosPlato = {
            nombre: this.nombrePlato.trim(),
            precio: parseFloat(this.precioPlato?.toString() || '0'),
            cat: (this.categoriaSeleccionada === 'NUEVA' ? this.nuevaCategoria : this.categoriaSeleccionada).toUpperCase().trim(),
            imagenUrl: this.imagenPreview, 
            disponible: true
        };

        if (this.editandoId) {
            await updateDoc(doc(db, "carta", this.editandoId), datosPlato);
        } else {
            await addDoc(collection(db, "carta"), datosPlato);
        }

        this.cerrarModal();
        this.mostrarAlerta('¡Éxito!', 'Producto guardado correctamente.');
    } catch (error) {
        console.error("Error al guardar:", error);
        this.mostrarAlerta('Error', 'Hubo un problema al guardar el plato.');
    } finally {
        this.guardando = false;
    }
  }

  async borrarProducto(id: string) {
    const alert = await this.alertController.create({
      header: 'Eliminar Plato',
      message: '¿Estás seguro de borrar este producto de la carta?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { 
          text: 'ELIMINAR', role: 'destructive',
          handler: async () => {
            await deleteDoc(doc(db, "carta", id));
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