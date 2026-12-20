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
  selector: 'benupload',
  templateUrl: './mse.html',
})
export class Mse implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allMSE: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  columns = [
    { data: 'id',                  title: 'ID',                   defaultContent: '' },
    { data: 'nameOfBusiness',      title: 'Name Of Business',     defaultContent: '' },
    { data: 'tradingName',         title: 'Trading Name',         defaultContent: '' },
    { data: 'registrationStatus',  title: 'Registration Status',  defaultContent: '' },
    { data: 'contactPerson',       title: 'Contact Person',       defaultContent: '' },
    { data: 'physicalAddress',     title: 'Physical Address',     defaultContent: '' },
    { data: 'yearsOfOperation',    title: 'Years Of Operation',   defaultContent: '' },
    { data: 'ownerSex',            title: 'Owner Sex',            defaultContent: '' },
    { data: 'ownerAge',            title: 'Owner Age',            defaultContent: '' },
    { data: 'ownerDOB',            title: 'Owner DOB',            defaultContent: '' },
    { data: 'contactNo',           title: 'Contact No',           defaultContent: '' },
    { data: 'province',            title: 'Province',             defaultContent: '' },
    { data: 'district',            title: 'District',             defaultContent: '' },
    { data: 'ward',                title: 'Ward',                 defaultContent: '' },
    { data: 'gps',                 title: 'GPS',                  defaultContent: '' },
    { data: 'gpsLatitude',         title: 'GPS Latitude',         defaultContent: '' },
    { data: 'gpsLongitude',        title: 'GPS Longitude',        defaultContent: '' },
    { data: 'gpsAltitude',         title: 'GPS Altitude',         defaultContent: '' },
    { data: 'gpsPrecision',        title: 'GPS Precision',        defaultContent: '' },
    { data: 'numberOfMales',       title: 'Number Of Males',      defaultContent: '' },
    { data: 'numberOfFemales',     title: 'Number Of Females',    defaultContent: '' },
    { data: 'total',               title: 'Total',                defaultContent: '' },
    { data: 'maleBeneficiaries',   title: 'Male Beneficiaries',   defaultContent: '' },
    { data: 'femaleBeneficiaries', title: 'Female Beneficiaries', defaultContent: '' },
  ];

  constructor(private http: HttpClient) {}

  ngOnInit() { this.fetchAllMSE(); }
  ngAfterViewInit() {}

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allMSE = this.mapDataToMSE(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapDataToMSE(data: any[]): any[] {
    return data.slice(1).map((row: any) => ({
      nameOfBusiness:     row[0],
      tradingName:        row[1],
      registrationStatus: row[2],
      contactPerson:      row[3],
      physicalAddress:    row[4],
      yearsOfOperation:   row[5],
      ownerSex:           row[6],
      ownerAge:           row[7],
      ownerDOB:           row[8],
      contactNo:          row[9],
      province:           row[10],
      district:           row[11],
      ward:               row[12],
      gps:                row[13],
      gpsLatitude:        row[14],
      gpsLongitude:       row[15],
      gpsAltitude:        row[16],
      gpsPrecision:       row[17],
      numberOfMales:      row[18],
      numberOfFemales:    row[19],
      total:              row[20],
      maleBeneficiaries:  row[21],
      femaleBeneficiaries: row[22],
    }));
  }

  buildSummary(data: any[]) {
    const total            = data.length;
    const maleOwned        = data.filter(r => (r.ownerSex || '').toLowerCase().startsWith('m')).length;
    const femaleOwned      = data.filter(r => (r.ownerSex || '').toLowerCase().startsWith('f')).length;
    const registered       = data.filter(r => (r.registrationStatus || '').toLowerCase() === 'registered').length;
    const totalMaleBen     = data.reduce((s, r) => s + (Number(r.maleBeneficiaries) || 0), 0);
    const totalFemaleBen   = data.reduce((s, r) => s + (Number(r.femaleBeneficiaries) || 0), 0);
    const totalBeneficiaries = data.reduce((s, r) => s + (Number(r.total) || 0), 0);
    this.summaryStats = {
      total, maleOwned, femaleOwned, registered,
      totalMaleBen, totalFemaleBen, totalBeneficiaries,
    };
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

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/MseExcelUpload`, formData)
      .pipe(catchError(err => {
        Swal.fire({ icon: 'error', title: 'Upload Failed', text: err.message || 'Error uploading file.' });
        return throwError(() => err);
      }))
      .subscribe(response => {
        this.failedRecords = response.failedRecords ?? [];
        this.uploadSummary = {
          totalRecords: response.totalRecords ?? (response.inserted + response.updated + response.failed),
          inserted: response.inserted,
          updated:  response.updated,
          failed:   response.failed,
        };
        this.fetchAllMSE();
      });
  }

  // ── updated: now uses int id ──────────────────────────────────────────────
  deleteMSE(id: number, nameOfBusiness: string) {
    Swal.fire({
      title: 'Are you sure?',
      icon: 'warning',
      showCancelButton: true,
      text: `Permanently delete: ${nameOfBusiness}.`,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http
        .delete(`${apiUrl}/api/beneficiary/DeleteMSE/${id}`)
        .pipe(catchError(err => {
          Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message });
          return throwError(() => err);
        }))
        .subscribe(() => {
          Swal.fire({ icon: 'success', title: 'Deleted!', text: 'MSE record deleted.' });
          if (this.dataTable) {
            this.dataTable.destroy();
            this.dataTable = null;
          }
          this.fetchAllMSE();
        });
    });
  }

  // ── updated: correct endpoint ─────────────────────────────────────────────
  fetchAllMSE() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/GetMSE`)
      .pipe(catchError(err => {
        console.error('Error fetching MSE:', err);
        return throwError(() => err);
      }))
      .subscribe(data => {
        console.log('MSE data from API:', data);
        this.allMSE = data;
        this.buildSummary(data);
        if (!this.dataTable) {
          setTimeout(() => this.initializeDataTable(data), 1);
        } else {
          this.dataTable.clear().rows.add(data).draw();
        }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) {
      console.warn('No MSE data to display.');
      return;
    }

    if (this.dataTable) {
      this.dataTable.destroy();
      this.dataTable = null;
    }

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
          // ── updated: pass row.id instead of string keys ──────────────────
          btn.addEventListener('click', () => this.deleteMSE(row.id, row.nameOfBusiness));
          cell.appendChild(btn);
        },
      },
    ];

    this.dataTable = $('#dtMSE').DataTable({
      processing:  true,
      pagingType:  'full_numbers',
      pageLength:  10,
      data,
      columns:     [...this.columns, ...actionCols],
      dom:         'BfrtipP',
      buttons:     ['copy', 'print', 'excel', 'colvis'],
      initComplete: function (this: any) {
        const api       = this.api();
        const searchRow = document.createElement('tr');
        api.columns().every(function (this: any) {
          const col   = this;
          const th    = document.createElement('th');
          const input = document.createElement('input');
          input.placeholder = 'Search';
          input.className   = 'form-control form-control-sm';
          input.addEventListener('keyup', function (this: HTMLInputElement) {
            col.search(this.value).draw();
          });
          th.appendChild(input);
          searchRow.appendChild(th);
        });
        api.table().header().querySelector('tr').insertAdjacentElement('afterend', searchRow);
      },
    });
  }
}