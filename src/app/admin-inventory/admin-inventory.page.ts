import { Component, OnInit, OnDestroy } from '@angular/core'; // 👈 Agregamos OnDestroy
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController } from '@ionic/angular'; 
import { IonButtons, IonButton } from '@ionic/angular/standalone';
import { db } from '../firebaseConfig';
import { collection, query, onSnapshot, doc, addDoc, updateDoc } from 'firebase/firestore';

@Component({
  selector: 'app-admin-inventory',
  templateUrl: './admin-inventory.page.html',
  styleUrls: ['./admin-inventory.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule] 
  
})
export class AdminInventoryPage implements OnInit, OnDestroy {
  inventario: any[] = [];
  isModalOpen = false;
  editandoId: string | null = null;
  insumoActual = { nombre: '', stock_actual: 0, stock_minimo: 0, unidad: 'und' };

  private unsubscribeInventario: any = null; // 👈 Guardamos el micrófono

  constructor(private alertController: AlertController) { }

  ngOnInit() {
    const q = query(collection(db, "inventario"));
    // 👇 Guardamos y silenciamos
    this.unsubscribeInventario = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
      this.inventario = list;
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Error inventario:", error);
    });
  }

  // 👇 Destruimos el micrófono al salir
  ngOnDestroy() {
    if (this.unsubscribeInventario) {
      this.unsubscribeInventario();
    }
  }

  abrirModal(item?: any) {
    if (item) {
      this.editandoId = item.id;
      this.insumoActual = { ...item }; 
    } else {
      this.editandoId = null;
      this.insumoActual = { nombre: '', stock_actual: 0, stock_minimo: 0, unidad: 'und' };
    }
    this.isModalOpen = true;
  }

  async guardarInsumo() {
    if (!this.insumoActual.nombre) {
      this.mostrarAlerta("Error", "El nombre del insumo es obligatorio");
      return;
    }
    try {
      if (this.editandoId) {
        await updateDoc(doc(db, "inventario", this.editandoId), this.insumoActual);
      } else {
        await addDoc(collection(db, "inventario"), this.insumoActual);
      }
      this.isModalOpen = false; 
    } catch (error) {
      this.mostrarAlerta("Error", "No se pudo guardar el insumo en Firebase.");
    }
  }

  async mostrarAlerta(header: string, message: string) {
    const alert = await this.alertController.create({ header, message, buttons: ['OK'] });
    await alert.present();
  }
}