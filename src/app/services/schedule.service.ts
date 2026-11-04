import { Injectable } from "@angular/core";
import { BaseService } from "./base.service";
import { environment } from "src/environments/environment";
import { HttpClient, HttpResponse } from "@angular/common/http";
import { Observable } from "rxjs";
import { catchError, map } from "rxjs/operators";

@Injectable({
  providedIn: "root"
})
export class ScheduleService extends BaseService {
  private readonly API = `${environment.BASE_URL}`;

  constructor(protected http: HttpClient) {
    super(http);
  }

  getSchedule(Id: String): Observable<any> {
    const url = `${this.API}doctorschedule/${Id}`;
    return this.http.get(url, this.httpOptions).pipe(
      map(this.extractData),
      catchError(this.handleError)
    );
  }
  getChilds(Id: String): Observable<any> {
    const url = `${this.API}child/user/${Id}`;
    return this.http.get(url, this.httpOptions).pipe(
      map(this.extractData),
      catchError(this.handleError)
    );
  }
  // The owner-checked PDF (travel certificate or schedule card), fetched with the login header.
  downloadPdf(childId: any): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.API}child/${childId}/Download-PDF`, { responseType: "blob", observe: "response" });
  }
  getVaccinationById(id: string): Observable<any> {
    const url = `${this.API}child/${id}/schedule`;
    return this.http.get(url, this.httpOptions).pipe(
      map(this.extractData),
      catchError(this.handleError)
    );
  }

  getAllDoctors(): Observable<any> {
    const url = `${this.API}Doctor/with-clinics`;
    return this.http.get(url, this.httpOptions).pipe(
      map(this.extractData),
      catchError(this.handleError)
    );
  }

  getDoctorByClinicId(clinicId: number): Observable<any> {
    const url = `${this.API}clinic/doctor/${clinicId}`;
    return this.http.get(url, this.httpOptions).pipe(
      map(this.extractData),
      catchError(this.handleError)
    );
  }

  updateChildClinicId(doctorId: number, childId: number): Observable<any> {
    const url = `${this.API}Doctor/update-clinic-id?doctorId=${doctorId}&childId=${childId}`;
    return this.http.patch<any>(url, {}, this.httpOptions).pipe(
      catchError(this.handleError)
    );
  }

  updateVaccinationDate(data , max , min , gap): Observable<any> {
    const url = `${this.API}schedule/Reschedule?ignoreMaxAgeRule=${max}&ignoreMinAgeFromDOB=${min}&ignoreMinGapFromPreviousDose=${gap}&isParent=true`;
    return this.http.put(url, data, this.httpOptions)
      .pipe(
        catchError(this.handleError)
      );
  }

  addBooking(data): Observable<any> {
    //const url = `${this.API_VACCINE}schedule/Reschedule?ignoreMaxAgeRule=${max}false&ignoreMinAgeFromDOB=false&ignoreMinGapFromPreviousDose=false`;
    const url = `${this.API}booking`;
    return this.http.post(url, data, this.httpOptions)
      .pipe(
        catchError(this.handleError)
      );
  }

  getFollowUps(childId: number): Observable<any> {
    const url = `${this.API}child/followup`;
    return this.http.post(url, { ChildId: childId, DoctorId: 0 }, this.httpOptions)
      .pipe(
        map(this.extractData),
        catchError(this.handleError)
      );
  }

 
}
