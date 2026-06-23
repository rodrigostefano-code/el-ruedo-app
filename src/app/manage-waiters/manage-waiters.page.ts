import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertController } from '@ionic/angular';
// 👇 1. IMPORTAMOS LAS PIEZAS EXACTAS PARA SALVAR EL DISEÑO
import { IonHeader, IonToolbar, IonTitle, IonContent, IonFab, IonFabButton, IonIcon, IonButton, IonModal } from '@ionic/angular/standalone';

import { db } from '../firebaseConfig';
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { addIcons } from 'ionicons';
import { trashOutline, add } from 'ionicons/icons';

@Component({
  selector: 'app-manage-waiters',
  templateUrl: './manage-waiters.page.html',
  styleUrls: ['./manage-waiters.page.scss'],
  standalone: true,
  // 👇 2. REGISTRAMOS CADA PIEZA PARA QUE ANDROID NO LAS BORRE
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonFab, IonFabButton, IonIcon, IonButton, IonModal]
})
export class ManageWaitersPage implements OnInit, OnDestroy { 
  personal: any[] = [];
  modalVisible = false;

  email = '';
  password = '';
  nombre = '';
  nuevoRol: 'mozo' | 'cocina' = 'mozo';

  private unsubscribeSnapshot: any;

  constructor(private alertController: AlertController) {
    addIcons({ trashOutline, add });
  }

  ngOnInit() {
    const q = query(collection(db, "usuarios"), where("rol", "in", ["mozo", "cocina"]));
    this.unsubscribeSnapshot = onSnapshot(q, (snapshot: any) => {
      const list = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
      list.sort((a: any, b: any) => a.rol.localeCompare(b.rol));
      this.personal = list;
    });
  }

  ngOnDestroy() {
    if (this.unsubscribeSnapshot) this.unsubscribeSnapshot();
  }

  async handleDeleteStaff(emailId: string, nombreEmpleado: string) {
    const alert = await this.alertController.create({
      header: 'Despedir / Eliminar',
      message: `¿Deseas eliminar del sistema a ${nombreEmpleado || emailId}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'ELIMINAR',
          role: 'destructive',
          handler: async () => {
            try {
              await deleteDoc(doc(db, "usuarios", emailId));
              this.mostrarAlerta("Éxito", "Usuario eliminado del sistema.");
            } catch (error) {
              this.mostrarAlerta("Error", "No se pudo eliminar el registro.");
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async handleAddStaff() {
    if (!this.email || !this.password || !this.nombre) {
      this.mostrarAlerta("Error", "Completa todos los campos");
      return;
    }
    if (this.password.length < 6) {
      this.mostrarAlerta("Error", "La contraseña debe tener al menos 6 caracteres");
      return;
    }

    const auth = getAuth();
    try {
      const cleanEmail = this.email.toLowerCase().trim();
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, this.password);

      await setDoc(doc(db, "usuarios", cleanEmail), {
        nombre: this.nombre,
        rol: this.nuevoRol,
        uid: userCredential.user.uid,
        sede: "Comas"
      });

      this.mostrarAlerta("Éxito", `El ${this.nuevoRol} fue agregado correctamente`);
      this.cerrarModal();
    } catch (error: any) {
      this.mostrarAlerta("Error", error.message);
    }
  }

  cerrarModal() {
    this.modalVisible = false;
    this.email = '';
    this.password = '';
    this.nombre = '';
    this.nuevoRol = 'mozo';
  }

  async mostrarAlerta(header: string, message: string) {
    const alert = await this.alertController.create({ header, message, buttons: ['OK'] });
    await alert.present();
  }
}