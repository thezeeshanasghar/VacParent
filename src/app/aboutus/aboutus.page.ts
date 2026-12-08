import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { LoginService } from 'src/app/services/login.service';
import { ToastService } from 'src/app/services/toast.service';
import { Storage } from '@ionic/storage';
//import { NativeStorage } from '@ionic-native/native-storage/ngx';
import { environment } from 'src/environments/environment';
import { DOCTOR1_KEY, isVaccinationCentreApp } from 'src/app/shared/brand';

@Component({
  selector: 'app-login',
  templateUrl: './aboutus.page.html',
  styleUrls: ['./aboutus.page.scss'],
})
export class AboutusPage implements OnInit {


  isDoctor1 = false;
  fg: FormGroup;
  obj:any;
  
  constructor(
    public router: Router,
    public alertController: AlertController,
    private toastService: ToastService,
    private nativeStorage: Storage,
    private loadingController: LoadingController,
  ) { }

  ngOnInit() {
      
  }

  ionViewWillEnter() {
    this.nativeStorage.get(DOCTOR1_KEY).then(value => {
      this.isDoctor1 = value === true && !isVaccinationCentreApp();
    });
  }

}
