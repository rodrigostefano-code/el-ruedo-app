import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; 
import { IonicModule } from '@ionic/angular';
import { Router } from '@angular/router';

// 👇 1. IMPORTAMOS FIREBASE REAL 
import { auth, db } from '../firebaseConfig';
import { signInWithEmailAndPassword, setPersistence, browserSessionPersistence } from 'firebase/auth';;
import { doc, getDoc } from 'firebase/firestore';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule] 
})
export class LoginPage implements OnInit {
  email = '';
  password = '';
  loading = false;
  mensajeError = '';

  constructor(private router: Router) { }

  ngOnInit() {}

  async handleLogin() {
    this.mensajeError = '';

    if (!this.email.trim() || !this.password.trim()) {
      this.mostrarError("⚠️ Por favor, completa todos los campos.");
      return;
    }

    this.loading = true;

    try {
      const cleanEmail = this.email.toLowerCase().trim();

      // 👇 1. MAGIA: AISLAR LA SESIÓN SOLO A ESTA PESTAÑA 👇
      await setPersistence(auth, browserSessionPersistence);

      // 👇 2. NOS CONECTAMOS A FIREBASE AUTH
      await signInWithEmailAndPassword(auth, cleanEmail, this.password);
      
      // 👇 3. BUSCAMOS EL ROL EN FIRESTORE
      const userRef = doc(db, "usuarios", cleanEmail);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const data = userSnap.data();
        
        // 👇 4. REDIRIGIMOS SEGÚN EL ROL (Igual que en React Native)
        if (data['rol'] === 'admin') {
          this.router.navigate(['/admin-tabs']); 
        } else if (data['rol'] === 'cocina') {
          this.router.navigate(['/cocina']); 
        } else {
          // Si es mozo
          this.router.navigate(['/mozo-tabs']); 
        }
      } else {
        this.mostrarError("🚫 Perfil no encontrado en la base de datos.");
      }
    } catch (error: any) {
      console.log("Error de login:", error.code); 
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        this.mostrarError("🔐 Credenciales incorrectas. Verifica tus datos.");
      } else if (error.code === 'auth/network-request-failed') {
        this.mostrarError("🌐 Error de red. Revisa tu internet.");
      } else {
        this.mostrarError("❌ Error al acceder. Inténtalo de nuevo.");
      }
    } finally {
      this.loading = false;
    }
  }

  mostrarError(mensaje: string) {
    this.mensajeError = mensaje;
    setTimeout(() => this.mensajeError = '', 5000);
  }
}