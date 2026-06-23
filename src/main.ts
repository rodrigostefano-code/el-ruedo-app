import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

// Importa los iconos que necesitas globalmente
import { addIcons } from 'ionicons';
import * as allIcons from 'ionicons/icons';

addIcons({ ...allIcons }); // Esto registra TODOS los iconos de Ionic de golpe

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes),
  ],
});