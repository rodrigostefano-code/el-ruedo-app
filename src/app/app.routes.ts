import { Routes } from '@angular/router';
import { roleGuard } from './role.guard'; 

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () => import('./login/login.page').then(m => m.LoginPage)
  },
  
  // ==========================================
  // 👨‍🍳 MUNDO COCINA
  // ==========================================
  {
    path: 'cocina',
    loadComponent: () => import('./cocina/cocina.page').then(m => m.CocinaPage),
    canActivate: [roleGuard],
    data: { roles: ['cocina', 'admin'] }
  },
  
  // ==========================================
  // 🧑‍🍳 MUNDO DEL MOZO (BARRA INFERIOR)
  // ==========================================
  {
    path: 'mozo-tabs',
    loadComponent: () => import('./mozo-tabs/mozo-tabs.page').then( m => m.MozoTabsPage),
    canActivate: [roleGuard],
    data: { roles: ['mozo', 'admin'] },
    children: [
      {
        path: 'mesas', 
        loadComponent: () => import('./tables/tables.page').then(m => m.TablesPage)
      },
      {
        path: 'carta', 
        loadComponent: () => import('./menu/menu.page').then( m => m.MenuPage)
      },
      {
        path: 'perfil', 
        loadComponent: () => import('./waiter-stats/waiter-stats.page').then( m => m.WaiterStatsPage)
      },
      {
        path: '',
        redirectTo: 'mesas',
        pathMatch: 'full'
      }
    ]
  },

  // 👇 ========================================== 👇
  // 🌟 PANTALLA VIP DEL ADMIN (SIN BARRA INFERIOR)
  // 👇 ========================================== 👇
  {
    path: 'admin-reporte',
    loadComponent: () => import('./waiter-stats/waiter-stats.page').then( m => m.WaiterStatsPage),
    canActivate: [roleGuard],
    data: { roles: ['admin'] } // Solo entra el admin
  },
  
  // ==========================================
  // 👑 MUNDO ADMIN (BARRA INFERIOR)
  // ==========================================
  {
    path: 'admin-tabs',
    loadComponent: () => import('./admin-tabs/admin-tabs.page').then( m => m.AdminTabsPage),
    canActivate: [roleGuard],
    data: { roles: ['admin'] },
    children: [
      {
        path: 'resumen', 
        loadComponent: () => import('./tab1/tab1.page').then(m => m.Tab1Page)
      },
      {
        path: 'personal', 
        loadComponent: () => import('./manage-waiters/manage-waiters.page').then( m => m.ManageWaitersPage)
      },
      {
        path: 'almacen', 
        loadComponent: () => import('./admin-inventory/admin-inventory.page').then( m => m.AdminInventoryPage)
      },
      {
        path: 'carta', 
        loadComponent: () => import('./admin-menu-editor/admin-menu-editor.page').then( m => m.AdminMenuEditorPage)
      },
      {
        path: 'monitor', 
        loadComponent: () => import('./tables/tables.page').then(m => m.TablesPage)
      },
      {
        path: '',
        redirectTo: 'resumen',
        pathMatch: 'full'
      }
    ]
  }
];