import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { BottomSheetComponent } from './bottom-sheet/bottom-sheet.component';

import { InstantPipe, DayPipe } from './time';

@NgModule({
  declarations: [BottomSheetComponent, InstantPipe, DayPipe],
  imports: [CommonModule, IonicModule],
  exports: [BottomSheetComponent, InstantPipe, DayPipe]
})
export class SharedModule {}
