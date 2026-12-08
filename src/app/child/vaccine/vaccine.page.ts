import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";
import { LoadingController } from "@ionic/angular";
import { ScheduleService } from "src/app/services/schedule.service";
import { BookingService } from "src/app/services/booking.service";
import { ToastService } from "src/app/services/toast.service";
import { ActivatedRoute, Router } from "@angular/router";
import { Storage } from "@ionic/storage";
import { environment } from "src/environments/environment";
import * as moment from "moment";
//import { BulkService } from "src/app/services/bulk.service";
import { AlertController } from '@ionic/angular';
//import { DocumentViewer } from '@ionic-native/document-viewer/ngx';
import { ChangeDetectorRef, AfterContentChecked } from '@angular/core';
import { DatePicker } from '@ionic-native/date-picker/ngx';
//import { mobiscroll, MbscCalendarOptions } from '@mobiscroll/angular';
import { FormGroup, FormBuilder, FormControl, FormArray, Validators } from "@angular/forms";
//const { GoogleSpreadsheet } = require('google-spreadsheet');
import { Platform } from '@ionic/angular';
import { AuthSession } from 'src/app/services/auth-session';


import { today as todayDay, parseDay, toLegacyDay } from 'src/app/shared/time';
import { whatsAppUrl, openExternal } from 'src/app/shared/whatsapp';
@Component({
  selector: "app-vaccine",
  templateUrl: "./vaccine.page.html",
  styleUrls: ["./vaccine.page.scss"]
})
export class VaccinePage {
  fg1: FormGroup;
  homeBook = false;
  bookingType: string = '';
  isHomeBookingDoctor = false;
  showTypeChooser = false;
  pendingBookVaccines: any[] = [];
  homeCities: string[] = [];
  groupPickerOpen: any = {};
  itemPickerOpen: any = {};
  given = 0;
  due = 0;
  missed = 0;
  upcomingCount = 0;
  progressPct = 0;
  activeTab: 'upcoming' | 'completed' = 'upcoming';
  vaccine: any[] = [];
  dataGrouping: any[] = [];
  pendingGroups: any[] = [];
  completedGroups: any[] = [];
  childId: any;
  dobFormatted = '';
  childInitials = '';

  // ── Calendar sheet (3c) state ─────────────────────────────────────────────
  calCursor: moment.Moment = moment(todayDay(), 'YYYY-MM-DD');
  calWeeks: any[][] = [];
  weekdayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  // Date-picker overlay state
  datePickerOpen = false;
  datePickerTitle = 'Select Date';
  pickedDate: string = todayDay();
  datePickerMin: string = todayDay();
  private _datePickerCallback: ((date: string) => void) | null = null;

  Pneum2Date: any;
  today = moment(todayDay(), 'YYYY-MM-DD').valueOf();
  next = false;
  Child: any;
  age: any;
  private readonly API_VACCINE = `${environment.BASE_URL}`
  userId: any;

  constructor(
    public loadingController: LoadingController,
    public route: ActivatedRoute,
    public router: Router,
    private vaccineService: ScheduleService,
    private bookingService: BookingService,
    //private bulkService: BulkService,
    private toastService: ToastService,
    public alertController: AlertController,
    private cdref: ChangeDetectorRef,
    private datePicker: DatePicker,
    private formBuilder: FormBuilder,
    private platform: Platform,
    private storage: Storage
  ) { }

  ionViewDidEnter() {
    this.childId = this.route.snapshot.paramMap.get("id");
    this.getVaccination();

    this.fg1 = this.formBuilder.group({
      ChildId: new FormControl(''),
      UserId: new FormControl(''),
      ChildName: new FormControl("", Validators.required),
      FatherName: new FormControl("", Validators.required),
      Email: new FormControl(
        "",
        Validators.compose([
          Validators.pattern(
            "^[_A-Za-z0-9-\\+]+(\\.[_A-Za-z0-9-]+)*@[A-Za-z0-9-]+(\\.[A-Za-z0-9]+)*(\\.[A-Za-z]{2,})$"
          )
        ])
      ),
      DOB: new FormControl(''),
      Vaccines: new FormControl('', Validators.required),
      Phone: new FormControl(''),
      Address: new FormControl(''),
      Location: new FormControl(''),
      BookingDate: toLegacyDay(todayDay()),
      PreferredDate: new FormControl(todayDay()),
      City: [null],
      Comments: new FormControl(''),
      Status: 'Booked'
    });

    this.storage.get(environment.USER_Id).then(id => {
      this.userId = id;
      this.fg1.controls['UserId'].setValue(id);
    });
  }

  calculateAge(birthday: string) {
    const t = todayDay();
    const b = parseDay(birthday);
    let years = +t.substring(0, 4) - +b.substring(0, 4);
    let months = +t.substring(5, 7) - +b.substring(5, 7);
    let days = +t.substring(8, 10) - +b.substring(8, 10);
    if (months < 0 || (months === 0 && days < 0)) {
      years--;
      months += 12;
    }
    if (days < 0) {
      months--;
      const lastMonth = new Date(Date.UTC(+t.substring(0, 4), +t.substring(5, 7) - 1, 0)).getUTCDate(); // time-ok
      days += lastMonth;
    }
    return `${years} Years ${months} Months`;
  }


  async loadGoogleSheet() {
  }


  async getVaccination() {
    const loading = await this.loadingController.create({
      message: "Loading"
    });

    await loading.present();
    this.vaccineService
      .getVaccinationById(this.route.snapshot.paramMap.get("id"))
      .subscribe(
        res => {
          if (res.IsSuccess) {
            // res.ResponseData = res.ResponseData.filter(item=> (!item.IsSkip));
            //original code
            this.vaccine = res.ResponseData.filter(x => x.IsSkip != true);
            if (!this.vaccine.length) {
              loading.dismiss();
              this.toastService.create('No vaccination schedule found for this child yet.', 'danger');
              return;
            }
            // The page reloads after every reschedule and on every re-entry: start the tallies from zero
            // and compare by calendar day, so a dose due today is "upcoming", not "missed".
            this.given = 0;
            this.due = 0;
            this.missed = 0;
            this.next = false;
            this.today = moment(todayDay(), 'YYYY-MM-DD').valueOf();
            this.Child = (this.vaccine[0].Child);
            this.dobFormatted = moment(this.Child.DOB, "DD-MM-YYYY").format("DD MMM YYYY");
            this.childInitials = (this.Child.Name || '')
              .split(' ')
              .filter(p => p.length > 0)
              .slice(0, 2)
              .map(p => p[0].toUpperCase())
              .join('');
            this.isHomeBookingDoctor = this.Child.IsHomeBookingDoctor === true;
            this.homeCities = [];
            this.fg1.controls['ChildId'].setValue(this.Child.Id);
            this.fg1.controls['ChildName'].setValue(this.Child.Name);
            this.fg1.controls['FatherName'].setValue(this.Child.FatherName);
            this.fg1.controls['DOB'].setValue(this.Child.DOB);
            this.fg1.controls['Email'].setValue(this.Child.Email);
            this.fg1.controls['Phone'].setValue(this.Child.User.MobileNumber);
            this.fg1.controls['City'].setValue(this.Child.City);
            // pre-fill last address/location
            this.bookingService.getLastBooking(this.Child.Id).subscribe(
              function(r) {
                if (r && r.IsSuccess && r.ResponseData) {
                  if (r.ResponseData.Address) this.fg1.controls['Address'].setValue(r.ResponseData.Address);
                  if (r.ResponseData.Location) this.fg1.controls['Location'].setValue(r.ResponseData.Location);
                  if (r.ResponseData.City) this.fg1.controls['City'].setValue(r.ResponseData.City);
                }
              }.bind(this),
              function() {}
            );
            //this.fg1.controls['BookingDate'].setValue(this.Child.User.BookingDate);

            this.age = this.calculateAge(moment(this.Child.DOB, "DD-MM-YYYY").format("YYYY-MM-DD"));
            this.vaccine.forEach(doc => {
              doc.Date = moment(doc.Date, "DD-MM-YYYY").format("YYYY-MM-DD");
              if (doc.GivenDate)
                doc.GivenDate = moment(doc.GivenDate, "DD-MM-YYYY").format("YYYY-MM-DD");


              var date1 = moment(doc.Date, 'YYYY-MM-DD').valueOf();
              if (!this.next && this.today < date1) {
                doc.Next = true;
                this.next = true;
              }
              else
                doc.Next = false;

              //given due missed calculation

              if (doc.IsDone == true)
                this.given++;
              else if (doc.IsDone != true && this.today <= date1)
                this.due++;
              else
                this.missed++;

              //  console.log(this.today); console.log(date1);

              // Precomputed display state (avoids re-evaluating on every change-detection cycle)
              const isMissed = !doc.IsDone && !doc.Due2EPI && this.today > date1;
              doc._isMissed = isMissed;

            });
            //console.log(this.due);

            const grouped = this.groupBy(this.vaccine, "Date");
            this.dataGrouping = Object.keys(grouped).map(date => {
              const items = grouped[date];
              const allDone = items.every(d => d.IsDone);
              const anyMissed = items.some(d => d._isMissed);
              const dueSoonMs = 7 * 24 * 60 * 60 * 1000;
              const isDueSoon = !anyMissed && (moment(date, 'YYYY-MM-DD').valueOf() - this.today) <= dueSoonMs;
              return {
                date,
                items,
                _allDone: allDone,
                _hasInvoice: items.some(d => d.IsDone && d.GivenDate),
                _invoiceDate: (items.find(d => d.IsDone && d.GivenDate) || {} as any).Date || '',
                _groupStatus: allDone ? 'completed' : anyMissed ? 'overdue' : isDueSoon ? 'due' : 'upcoming'
              };
            }).sort((a, b) => a.date.localeCompare(b.date));

            this.pendingGroups = this.dataGrouping.filter(g => !g._allDone);
            this.completedGroups = this.dataGrouping.filter(g => g._allDone);

            // Summary metrics for the progress card.
            // Completed = given; Upcoming = not yet given with a future date;
            // Missed = not given and past its date.
            const total = this.vaccine.length;
            this.progressPct = total ? Math.round((this.given / total) * 100) : 0;
            // Upcoming stat counts only not-given doses due within the next 7 days.
            const weekMs = 7 * 24 * 60 * 60 * 1000;
            this.upcomingCount = this.vaccine.filter(d => {
              const t = moment(d.Date, 'YYYY-MM-DD').valueOf();
              return !d.IsDone && this.today <= t && (t - this.today) <= weekMs;
            }).length;

            loading.dismiss();
          } else {
            loading.dismiss();
            this.toastService.create(res.Message, "danger");
          }
        },
        err => {
          loading.dismiss();
          this.toastService.create(err, "danger");
        }
      );
  }

  groupBy(objectArray, property) {
    return objectArray.reduce(
      function (acc, obj) {
        var key = obj[property];
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(obj);
        return acc;
      },
      {}
    );
  }

  trackByGroupDate(index: number, group: any): string {
    return group.date;
  }

  trackByDoseId(index: number, dose: any): any {
    return dose.Id;
  }

  bookNow(vaccines: any[]) {
    if (this.isHomeBookingDoctor) {
      this.pendingBookVaccines = vaccines;
      this.showTypeChooser = true;
    } else {
      this.setHomeBook(true, 'clinic', vaccines);
    }
  }

  chooseBookingType(type: string) {
    this.showTypeChooser = false;
    this.setHomeBook(true, type, this.pendingBookVaccines);
  }

  bookingTypeChoice: string = 'home';

  /** "MMR · 2nd dose for Zainab" style context line for the booking sheets. */
  bookingContext(list: any[] = this.pendingBookVaccines): string {
    const names = (list || [])
      .filter(v => !v.IsDone && !v.Due2EPI)
      .map(v => v.Dose && v.Dose.Name)
      .filter(Boolean);
    const label = names.length > 1 ? `${names.length} vaccines` : (names[0] || 'Vaccine');
    const child = this.Child ? this.Child.Name : '';
    return child ? `${label} for ${child}` : label;
  }

  confirmBookingType() {
    this.chooseBookingType(this.bookingTypeChoice);
  }

  get clinicWhatsApp(): string {
    if (!this.Child) { return ''; }
    return whatsAppUrl(this.Child.ClinicPhone, 'Hello, I have a question about ' + this.Child.Name + "'s vaccines.");
  }

  askClinic() {
    openExternal(this.clinicWhatsApp);
  }

  /** Clinic display name, best-effort from the child's clinic record. */
  get clinicName(): string {
    if (this.Child && this.Child.Clinic && this.Child.Clinic.Name) return this.Child.Clinic.Name;
    return 'the clinic';
  }

  setHomeBook(value: boolean, type: string = '', vaccines: any[] = []) {
    this.homeBook = value;
    this.bookingType = type;
    if (value && type === 'home' && this.homeCities.length === 0) {
      var doctorId = (this.Child && this.Child.Clinic && this.Child.Clinic.DoctorId) ? this.Child.Clinic.DoctorId : 1;
      this.bookingService.getHomeCities(doctorId).subscribe(
        function(res) {
          if (res && res.IsSuccess && res.ResponseData) {
            this.homeCities = res.ResponseData.map(function(c) { return c.CityName; });
          }
        }.bind(this),
        function() {}
      );
    }
    if (value) {
      this.fg1.controls['Status'].setValue(type === 'home' ? 'HomeBooked' : 'ClinicBooked');
      var names = vaccines.filter(function(v) { return !v.IsDone && !v.Due2EPI; }).map(function(v) { return v.Dose.Name; }).join(', ');
      this.fg1.controls['Vaccines'].setValue(names);
      if (type !== 'home') {
        this.fg1.controls['Address'].setValue('');
        this.fg1.controls['Location'].setValue('');
      }
    }
  }

  shareLocation() {
    var self = this;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        function(position) {
          var lat = position.coords.latitude;
          var lng = position.coords.longitude;
          var mapsUrl = 'https://maps.google.com/?q=' + lat + ',' + lng;
          self.fg1.controls['Location'].setValue(mapsUrl);
          self.toastService.create('Location captured.');
        },
        function(err) {
          console.error('Location error', err);
        }
      );
    }
  }

  // In flight: the POST takes ~2 s and a second tap used to send a duplicate booking.
  bookingSubmitting = false;

  async submitBooking() {
    if (this.bookingSubmitting) { return; }
    if (this.bookingType === 'home') {
      if (!this.fg1.controls['City'].value) {
        this.toastService.create('Please select a city for home booking.', 'danger');
        return;
      }
      if (!this.fg1.controls['Address'].value || !this.fg1.controls['Address'].value.trim()) {
        this.toastService.create('Address is required for home booking.', 'danger');
        return;
      }
    }
    this.bookingSubmitting = true;
    this.bookingService.addBooking(this.fg1.value).subscribe(
      res => {
        this.bookingSubmitting = false;
        if (res.IsSuccess) {
          this.toastService.create(res.Message);
          this.homeBook = false;
        } else {
          this.toastService.create(res.Message || 'Could not send the request. Please try again.', "danger");
        }
      },
      err => {
        this.bookingSubmitting = false;
        this.toastService.create(err, "danger");
      }
    );
  }

  // Logged-in client: always the owner-checked PDF, never the public *Verify* routes (those are for QR/officer scans).
  // Travel children get the same certificate the clinic prints; the server decides, the name just mirrors its name.
  private readonly noCertificateMessage = 'The travel certificate is available once the first dose has been given.';

  printdata() {
    // Travel certificate needs at least one given dose (the server enforces this too).
    if (this.isTravelChild() && !(this.vaccine || []).some(d => d.IsDone == true)) {
      this.toastService.create(this.noCertificateMessage);
      return;
    }
    if (!this.inPhoneApp()) {
      this.downloadInBrowser();
    } else {
      this.download(this.childId);
    }
  }

  private isTravelChild(): boolean {
    return !!this.Child && String(this.Child.Type || '').toLowerCase() === 'travel';
  }

  // Mirrors the server's TravelPdfFileName (given-only copy).
  private pdfFileName(): string {
    if (!this.isTravelChild()) { return 'ChildSchedule.pdf'; }
    const name = String(this.Child.Name || 'Child').replace(/ /g, '_');
    return name + '_Travel_Immunization_Given_' + moment(todayDay(), 'YYYY-MM-DD').format('MMMM-DD-YYYY') + '.pdf';
  }

  private downloadInBrowser() {
    this.vaccineService.downloadPdf(this.childId).subscribe(
      res => {
        let filename = this.pdfFileName();
        const disposition = res.headers.get('Content-Disposition');
        const match = disposition ? /filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i.exec(disposition) : null;
        if (match && match[1]) { filename = decodeURIComponent(match[1]); }
        const url = window.URL.createObjectURL(new Blob([res.body], { type: 'application/pdf' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      },
      err => err && err.status === 409
        ? this.toastService.create(this.noCertificateMessage)
        : this.toastService.create('Could not download the PDF. Please try again.', 'danger')
    );
  }

  download(id: any) {
    this.saveFile(AuthSession.withToken(`${this.API_VACCINE}child/${id}/Download-PDF`), this.pdfFileName());
  }

  // Ionic 5 does not recognise Capacitor 8 and reports the phone app as a mobile browser, so look for
  // our own Android bridge instead of asking the platform.
  private inPhoneApp(): boolean {
    return !!(window as any).VpkDownload;
  }

  // Phone app: the native VpkDownload bridge saves into Downloads. Old APKs without it open the browser instead.
  private saveFile(url: string, filename: string) {
    const bridge = (window as any).VpkDownload;
    if (bridge && bridge.download) {
      bridge.download(url, filename);
    } else {
      window.open(url, '_system');
    }
  }

  async updateDate($event, vacId: any) {
    let newDate = $event.detail.value;
    newDate = moment(newDate, "YYYY-MM-DD").format("DD-MM-YYYY");
    let data = { Date: newDate, Id: vacId };
    this.vaccineService.updateVaccinationDate(data, false, false, false).subscribe(
      res => {
        if (res.IsSuccess) {
          this.getVaccination();
          this.toastService.create(res.Message);
        } else {
          this.resheduleAlert(res.Message, data);
        }
      },
      err => {
        this.toastService.create(err, "danger");
      }
    );
  }

  toggleGroupPicker(key: string) {
    this.groupPickerOpen[key] = !this.groupPickerOpen[key];
  }

  toggleItemPicker(id: any) {
    this.itemPickerOpen[id] = !this.itemPickerOpen[id];
  }

  promptReschedule(vacId: any) {
    this.datePickerTitle = 'Reschedule';
    this.pickedDate = todayDay();
    this._datePickerCallback = (dateStr: string) => {
      const newDate = moment(dateStr, 'YYYY-MM-DD').format('DD-MM-YYYY');
      const payload = { Date: newDate, Id: vacId };
      this.vaccineService.updateVaccinationDate(payload, false, false, false).subscribe(
        (res: any) => {
          if (res.IsSuccess) {
            this.getVaccination();
            this.toastService.create('Vaccine rescheduled successfully.');
          } else {
            this.rescheduleRuleAlert(res.Message, vacId);
          }
        },
        (err: any) => { this.toastService.create('Could not reschedule. Please try again.', 'danger'); }
      );
    };
    this.openCalendar();
  }

  promptBulkReschedule(vaccines: any[]) {
    this.datePickerTitle = 'Reschedule All';
    this.pickedDate = todayDay();
    this._datePickerCallback = (dateStr: string) => {
      const pending = vaccines.filter(v => !v.IsDone && !v.Due2EPI && v.IsSkip != true);
      let allOk = true;
      let firstError = '';
      let firstErrorVacId: any = null;
      let remaining = pending.length;
      if (remaining === 0) return;
      pending.forEach(v => {
        const payload = { Date: moment(dateStr, 'YYYY-MM-DD').format('DD-MM-YYYY'), Id: v.Id };
        this.vaccineService.updateVaccinationDate(payload, false, false, false).subscribe(
          (res: any) => {
            if (!res.IsSuccess && allOk) {
              allOk = false;
              firstError = res.Message;
              firstErrorVacId = v.Id;
            }
            remaining--;
            if (remaining === 0) {
              this.getVaccination();
              if (allOk) {
                this.toastService.create('All vaccines rescheduled successfully.');
              } else {
                this.rescheduleRuleAlert(firstError, firstErrorVacId);
              }
            }
          },
          () => { remaining--; }
        );
      });
    };
    this.openCalendar();
  }

  promptPreferredDate() {
    this.datePickerTitle = 'Preferred Date';
    const current = this.fg1.get('PreferredDate').value;
    this.pickedDate = current ? parseDay(current) : todayDay();
    this._datePickerCallback = (dateStr: string) => {
      this.fg1.get('PreferredDate').setValue(moment(dateStr, 'YYYY-MM-DD').format('YYYY-MM-DD'));
    };
    this.openCalendar();
  }

  /** Human label for the preferred-date field row (3b). */
  preferredDateLabel(): string {
    const v = this.fg1 && this.fg1.get('PreferredDate') ? this.fg1.get('PreferredDate').value : '';
    return v ? moment(v, 'YYYY-MM-DD').format('ddd, DD MMM YYYY') : 'Select date';
  }

  confirmDatePicker() {
    const dateStr = this.pickedDate ? this.pickedDate.split('T')[0] : '';
    if (!dateStr) return;
    this.datePickerOpen = false;
    if (this._datePickerCallback) {
      this._datePickerCallback(dateStr);
      this._datePickerCallback = null;
    }
  }

  // ── Calendar sheet (3c) ────────────────────────────────────────────────────
  private openCalendar() {
    const picked = this.pickedDate ? moment(this.pickedDate.split('T')[0], 'YYYY-MM-DD') : moment(todayDay(), 'YYYY-MM-DD');
    this.calCursor = picked.clone().startOf('month');
    this.buildCalendar();
    this.datePickerOpen = true;
  }

  buildCalendar() {
    const start = this.calCursor.clone().startOf('month').startOf('week');
    const end = this.calCursor.clone().endOf('month').endOf('week');
    const minDay = moment(this.datePickerMin, 'YYYY-MM-DD').startOf('day');
    const selected = this.pickedDate ? this.pickedDate.split('T')[0] : '';
    const weeks: any[][] = [];
    let cursor = start.clone();
    while (cursor.isSameOrBefore(end)) {
      const week: any[] = [];
      for (let i = 0; i < 7; i++) {
        const iso = cursor.format('YYYY-MM-DD');
        week.push({
          iso,
          day: cursor.date(),
          inMonth: cursor.month() === this.calCursor.month(),
          disabled: cursor.isBefore(minDay),
          selected: iso === selected
        });
        cursor.add(1, 'day');
      }
      weeks.push(week);
    }
    this.calWeeks = weeks;
  }

  calMonthLabel(): string {
    return this.calCursor.format('MMMM YYYY');
  }

  calPrev() {
    const minMonth = moment(this.datePickerMin, 'YYYY-MM-DD').startOf('month');
    if (this.calCursor.clone().subtract(1, 'month').isBefore(minMonth)) return;
    this.calCursor = this.calCursor.clone().subtract(1, 'month');
    this.buildCalendar();
  }

  calNext() {
    this.calCursor = this.calCursor.clone().add(1, 'month');
    this.buildCalendar();
  }

  selectCalDay(day: any) {
    if (day.disabled) return;
    this.pickedDate = day.iso;
    this.buildCalendar();
  }

  selectedDateLabel(): string {
    const d = this.pickedDate ? this.pickedDate.split('T')[0] : '';
    return d ? moment(d, 'YYYY-MM-DD').format('ddd, DD MMM') : '';
  }

  /** Lat,lng extracted from the captured maps URL (for the "captured" card). */
  get capturedCoords(): string {
    const loc = this.fg1 && this.fg1.controls['Location'] ? this.fg1.controls['Location'].value : '';
    if (!loc) return '';
    const m = /q=([\-0-9.]+),([\-0-9.]+)/.exec(loc);
    return m ? `${parseFloat(m[1]).toFixed(4)}, ${parseFloat(m[2]).toFixed(4)}` : '';
  }

  datepick() {
    this.datePicker.show({
      date: new Date(), // time-ok
      mode: 'date',
      androidTheme: this.datePicker.ANDROID_THEMES.THEME_HOLO_DARK
    }).then(
      date => console.log('Got date: ', date),
      err => console.log('Error occurred while getting date: ', err)
    );
  }

  async resheduleAlert(message, data) {
    const alert = await this.alertController.create({
      header: 'Alert',
      message: message,
      buttons: [
        {
          text: 'Ok',
          handler: () => {

          }
        }
      ]
    });
    await alert.present();
  }

  async rescheduleRuleAlert(rawMessage: string, vacId: any) {
    let friendlyMsg = 'This date is not allowed based on the vaccination schedule rules set by your doctor.';
    if (rawMessage) {
      const m = rawMessage.toLowerCase();
      if (m.indexOf('min age') !== -1 || m.indexOf('minage') !== -1 || m.indexOf('minimum age') !== -1 || m.indexOf('date of birth') !== -1) {
        friendlyMsg = 'The selected date is too early. This vaccine cannot be given before the child reaches the required minimum age.';
      } else if (m.indexOf('max age') !== -1 || m.indexOf('maxage') !== -1 || m.indexOf('maximum age') !== -1) {
        friendlyMsg = 'The selected date is too late. Please contact your doctor — this vaccine should have been given earlier.';
      } else if (m.indexOf('gap') !== -1 || m.indexOf('previous dose') !== -1 || m.indexOf('mingap') !== -1) {
        friendlyMsg = 'The selected date is too soon. There must be a minimum waiting period between doses of this vaccine. Please choose a later date.';
      } else if (m.indexOf('before') !== -1 || m.indexOf('same date') !== -1) {
        friendlyMsg = 'The selected date must be after the previous dose date. Please choose a later date.';
      }
    }
    const alert = await this.alertController.create({
      header: 'Date Not Allowed',
      message: friendlyMsg,
      buttons: [
        {
          text: 'Try Another Date',
          handler: () => {
            this.promptReschedule(vacId);
          }
        },
        { text: 'Cancel', role: 'cancel' }
      ]
    });
    await alert.present();
  }

  updateBulkDate(event: any, vaccines: any[]) {
    const raw = event.target.value;
    if (!raw) return;
    const newDate = moment(raw, 'YYYY-MM-DD').format('DD-MM-YYYY');
    vaccines.forEach(v => {
      if (!v.IsDone && !v.Due2EPI && v.IsSkip != true) {
        const data = { Date: newDate, Id: v.Id };
        this.vaccineService.updateVaccinationDate(data, false, false, false).subscribe(
          (res: any) => {
            if (res.IsSuccess) this.getVaccination();
          },
          () => {}
        );
      }
    });
    this.toastService.create('Rescheduled successfully');
  }

  triggerDownload(scheduleDate: string) {
    const sd = parseDay(scheduleDate);
    const url = `${this.API_VACCINE}child/${this.childId}/${sd}/invoice-file`;

    if (!this.inPhoneApp()) {
      window.open(AuthSession.withToken(url));
    } else {
      this.saveFile(AuthSession.withToken(url), `Invoice-${sd}.pdf`);
    }
  }

}

// https://stackoverflow.com/questions/14446511/most-efficient-method-to-groupby-on-a-array-of-objects
