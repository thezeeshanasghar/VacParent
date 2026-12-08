import { Component, OnInit, OnDestroy } from '@angular/core';

import { Platform } from '@ionic/angular';
import { SplashScreen } from '@ionic-native/splash-screen/ngx';
import { StatusBar } from '@ionic-native/status-bar/ngx';
import { Storage } from '@ionic/storage';
import { Subscription } from 'rxjs';
import { environment } from 'src/environments/environment';
import { LoginService } from 'src/app/services/login.service';
import { BookingService } from 'src/app/services/booking.service';
import { AuthSession } from 'src/app/services/auth-session';
import { PushService } from 'src/app/services/push.service';
import { DOCTOR1_KEY, VPK_LOGO, VC_LOGO, isVaccinationCentreApp } from 'src/app/shared/brand';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {
  public selectedIndex = 0;
  public unreadCount = 0;
  public menuLogo = VC_LOGO;
  public appPages = [
    {
      title: 'Dashboard',
      url: '/dashboard',
      icon: 'home'
    },
    {
      title: 'My Group',
      url: '/child',
      icon: 'people'
    },
    {
      title: 'Vaccines',
      url: '/vaccines',
      icon: 'school'
    },
    {
      title: 'About Us',
      url: '/about',
      icon: 'information-circle'
    },
    {
      title: 'Change Password',
      url: '/change-password',
      icon: 'lock-closed'
    }
  ];
  private notificationsSub: Subscription;

  constructor(
    private platform: Platform,
    private splashScreen: SplashScreen,
    private statusBar: StatusBar,
    private storage: Storage,
    public loginservice: LoginService,
    public bookingService: BookingService,
    private push: PushService
  ) {
    this.initializeApp();
  }

  initializeApp() {
    this.platform.ready().then(() => {
      this.statusBar.styleDefault();
      this.splashScreen.hide();
    });
  }

  // Same rule as the Home header: Vaccine.pk only for Doctor 1's parents.
  refreshMenuLogo() {
    this.storage.get(DOCTOR1_KEY).then(value => {
      this.menuLogo = value === true && !isVaccinationCentreApp() ? VPK_LOGO : VC_LOGO;
    });
  }

  ngOnInit() {
    this.refreshMenuLogo();
    // const path = window.location.pathname.split('folder/')[1];
    // if (path !== undefined) {
    //   this.selectedIndex = this.appPages.findIndex(page => page.title.toLowerCase() === path.toLowerCase());
    // }

    // Auto-login from a WhatsApp reminder deep link (.../child/vaccine/:id?t=<token>).
    // If a token is present we exchange it for the parent's session BEFORE the
    // normal session check, so the vaccine page opens logged-in with no manual login.
    const token = this.getQueryParam('t');
    if (token) {
      this.loginservice.linkLogin(token).subscribe(
        function(res) {
          if (res && res.IsSuccess && res.ResponseData) {
            this.storage.set(environment.USER, res.ResponseData);
            this.storage.set(environment.USER_Id, res.ResponseData.Id);
            AuthSession.set(this.storage, res.ResponseData.Token);
            this.loginservice.changeState(true);
            this.push.start();
          }
          this.stripTokenFromUrl();
          this.initSession();
        }.bind(this),
        function() {
          // Bad/expired link: fall through to the normal (unauth) flow.
          this.stripTokenFromUrl();
          this.initSession();
        }.bind(this)
      );
      return;
    }

    this.initSession();
  }

  // Reads the current session and loads parent notifications if logged in.
  private initSession() {
    this.storage.get(environment.USER_Id).then(value => {
      if (value) {
        this.loginservice.changeState(true);
        this.push.start();
        this.notificationsSub = this.bookingService.getParentNotifications(value).subscribe(
          function(res) {
            if (res && res.IsSuccess && Array.isArray(res.ResponseData)) {
              this.bookingService.unreadCount = res.ResponseData.filter(function(n) { return !n.IsRead; }).length;
            } else {
              this.bookingService.unreadCount = 0;
            }
          }.bind(this),
          function() {}
        );
      }
    });
  }

  private getQueryParam(name: string): string {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get(name) || '';
    } catch (e) {
      return '';
    }
  }

  // Remove the ?t=... token from the address bar without a reload, so it isn't
  // shared or bookmarked once consumed. Keeps the path (/child/vaccine/:id) intact.
  private stripTokenFromUrl() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('t')) {
        url.searchParams.delete('t');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch (e) { /* no-op */ }
  }

  ngOnDestroy() {
    if (this.notificationsSub) this.notificationsSub.unsubscribe();
  }

  clearStorage() {
    // The unregister request is sent (with the login token) before the session is cleared; not awaited,
    // because the menu item navigates to /login straight away and must find the session gone.
    this.push.stop();
    this.storage.clear();
  }
}