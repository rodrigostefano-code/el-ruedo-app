import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'filter',
  standalone: true // ¡Importante para que funcione en tu Ionic actual!
})
export class FilterPipe implements PipeTransform {
  transform(items: any[], searchText: string): any[] {
    if (!items) return [];
    if (!searchText) return items;
    
    searchText = searchText.toLowerCase();
    
    return items.filter(it => {
      // Filtra por el nombre del producto
      return it.nombre && it.nombre.toLowerCase().includes(searchText);
    });
  }
}