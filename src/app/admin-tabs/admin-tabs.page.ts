import { Component } from '@angular/core';
// 👇 Importamos las piezas exactas de Ionic Standalone
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { pieChart, people, cube, fastFood, desktop } from 'ionicons/icons';

@Component({
  selector: 'app-admin-tabs',
  templateUrl: './admin-tabs.page.html',
  styleUrls: ['./admin-tabs.page.scss'],
  standalone: true,
  // 👇 Le declaramos las piezas aquí
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel] 
})
export class AdminTabsPage {
  constructor() { 
    addIcons({ pieChart, people, cube, fastFood, desktop });
  }
}