import { Component, OnInit, AfterViewInit } from '@angular/core';
import * as XLSX from 'xlsx';
import { HttpClient } from '@angular/common/http';
import Swal from 'sweetalert2';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
declare var $: any;
declare var bootstrap: any;

const apiUrl = environment.apiUrl;

interface UploadResponse {
  message: string; totalRecords: number; inserted: number;
  updated: number; failed: number; failedRecords: any[];
}

@Component({
  selector: 'wateruser-upload',
  templateUrl: 'wateruser.html',
})
export class WaterUsersComponent implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allWaterUsers: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  constructor(private http: HttpClient) {}
  ngOnInit() { this.fetchAllWaterUsers(); }
  ngAfterViewInit() {}

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allWaterUsers = this.mapExcelToWaterUsers(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapExcelToWaterUsers(data: any[]): any[] {
    return data.slice(1).map((row: any) => ({
      province: row[0], district: row[1], ward: row[2],
      nameOfTheWaterPoint: row[3], firstNameOfHhh: row[4], surnameOfHhh: row[5],
      householdIdentifier: row[6], gender: row[7], yob: row[8], ageStatus: row[9],
      contactNumber: row[10], genderOfHhh: row[11], pwdStatus: row[12],
      familySize: row[13], male: row[14], female: row[15],
      numberOfLivestockOwnedAccessingTheWaterPoint: row[16],
    }));
  }

  buildSummary(data: any[]) {
    const total = data.length;
    const male = data.filter(r => (r.gender || r.genderOfHhh || '').toLowerCase().startsWith('m')).length;
    const female = data.filter(r => (r.gender || r.genderOfHhh || '').toLowerCase().startsWith('f')).length;
    const disabled = data.filter(r => (r.pwdStatus || '').toLowerCase() === 'yes').length;
    const totalMaleHH = data.reduce((s, r) => s + (Number(r.male) || 0), 0);
    const totalFemaleHH = data.reduce((s, r) => s + (Number(r.female) || 0), 0);
    const totalLivestock = data.reduce((s, r) => s + (Number(r.numberOfLivestockOwnedAccessingTheWaterPoint) || 0), 0);
    this.summaryStats = { total, male, female, disabled, totalMaleHH, totalFemaleHH, totalLivestock };
  }

  openPreview(record: any) {
    this.selectedRecord = record;
    setTimeout(() => {
      const el = document.getElementById('previewModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  sendSelectedData() {
    if (!this.fileToUpload) {
      Swal.fire({ icon: 'error', title: 'No File Selected', text: 'Please select a file to upload.' });
      return;
    }
    const formData = new FormData();
    formData.append('file', this.fileToUpload, this.fileToUpload.name);

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/WaterUsersExcelUpload`, formData)
      .pipe(catchError(err => {
        Swal.fire({ icon: 'error', title: 'Upload Failed', text: err.message || 'Error uploading file.' });
        return throwError(() => err);
      }))
      .subscribe(response => {
        this.failedRecords = response.failedRecords ?? [];
        this.uploadSummary = {
          totalRecords: response.totalRecords ?? (response.inserted + response.updated + response.failed),
          inserted: response.inserted, updated: response.updated, failed: response.failed,
        };
        this.fetchAllWaterUsers();
      });
  }

  deleteWaterUser(householdIdentifier: string, nameOfTheWaterPoint: string) {
    Swal.fire({
      title: 'Are you sure?', icon: 'warning', showCancelButton: true,
      text: `Permanently delete water user: ${householdIdentifier}.`,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete it!',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http.delete(`${apiUrl}/api/beneficiary/DeleteWaterUser/${encodeURIComponent(householdIdentifier)}/${encodeURIComponent(nameOfTheWaterPoint)}`)
        .pipe(catchError(err => { Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message }); return throwError(() => err); }))
        .subscribe(() => { Swal.fire({ icon: 'success', title: 'Deleted!', text: 'Water user deleted.' }); this.fetchAllWaterUsers(); });
    });
  }

  fetchAllWaterUsers() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/wateruser`)
      .pipe(catchError(err => { console.error(err); return throwError(() => err); }))
      .subscribe(data => {
        this.allWaterUsers = data;
        this.buildSummary(data);
        if (!this.dataTable) { setTimeout(() => this.initializeDataTable(data), 1); }
        else { this.dataTable.clear().rows.add(data).draw(); }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) return;
    const columns: any[] = Object.keys(data[0]).map(key => ({ data: key, title: key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()) }));
    const actionCols = [
      {
        data: null, title: 'Preview', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-outline-info me-1';
          btn.innerHTML = '<i class="fa fa-eye"></i>';
          btn.addEventListener('click', () => this.openPreview(row));
          cell.appendChild(btn);
        },
      },
      {
        data: null, title: 'Delete', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-danger';
          btn.innerHTML = '<i class="fa fa-trash"></i>';
          btn.addEventListener('click', () => this.deleteWaterUser(row.householdIdentifier, row.nameOfTheWaterPoint));
          cell.appendChild(btn);
        },
      },
    ];
    this.dataTable = $('#dtWaterUsers').DataTable({
      processing: true, pagingType: 'full_numbers', pageLength: 10,
      data, columns: [...columns, ...actionCols], dom: 'BfrtipP',
      buttons: ['copy', 'print', 'excel', 'colvis'],
      initComplete: function (this: any) {
        const api = this.api();
        const searchRow = document.createElement('tr');
        api.columns().every(function (this: any) {
          const col = this; const th = document.createElement('th');
          const input = document.createElement('input');
          input.placeholder = 'Search'; input.className = 'form-control form-control-sm';
          input.addEventListener('keyup', function (this: HTMLInputElement) { col.search(this.value).draw(); });
          th.appendChild(input); searchRow.appendChild(th);
        });
        api.table().header().querySelector('tr').insertAdjacentElement('afterend', searchRow);
      },
    });
  }
}