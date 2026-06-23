import { Component, OnInit } from '@angular/core';
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { grid, book, person } from 'ionicons/icons';

@Component({
  selector: 'app-mozo-tabs',
  templateUrl: './mozo-tabs.page.html',
  styleUrls: ['./mozo-tabs.page.scss'],
  standalone: true,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel]
})
export class MozoTabsPage implements OnInit {
  constructor() { 
    addIcons({ grid, book, person });
  }
  ngOnInit() { }
}