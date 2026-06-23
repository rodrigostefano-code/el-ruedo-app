import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { auth, db } from './firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';

export const roleGuard: CanActivateFn = async (route) => {
  const router = inject(Router);
  const rolesPermitidos = route.data['roles'] as Array<string>;

  // 1. Esperamos a que Firebase cargue la sesión de esta pestaña
  await auth.authStateReady(); 
  const user = auth.currentUser;

  // 2. Si no hay nadie logueado, patada al login
  if (!user || !user.email) {
    router.navigate(['/login'], { replaceUrl: true });
    return false;
  }

  // 3. Verificamos su rol en la base de datos
  const userDoc = await getDoc(doc(db, "usuarios", user.email));
  if (userDoc.exists()) {
    const userRole = userDoc.data()['rol'];
    
    // Si su rol está en la lista de permitidos, entra.
    if (rolesPermitidos.includes(userRole)) {
      return true;
    }
  }

  // 4. Si intentó hacer trampa (ej. Mozo intentando entrar a Admin), patada al login
  router.navigate(['/login'], { replaceUrl: true });
  return false;
};