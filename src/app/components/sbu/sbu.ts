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
  selector: 'sbu-upload',
  templateUrl: './sbu.html',
})
export class SBUComponent implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allSBU: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  constructor(private http: HttpClient) {}
  ngOnInit() { this.fetchAllSBU(); }
  ngAfterViewInit() {}

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allSBU = this.mapExcelToSBU(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapExcelToSBU(data: any[]): any[] {
    return data.slice(1).map(row => ({
      province: row[0], district: row[1], ward: row[2],
      nameOfSchoolBusinessUnit: row[3], numberOfFemaleStudents: row[4],
      numberOfMaleStudents: row[5], nameOfSchoolHead: row[6],
      contactNumberOfTheSchoolHead: row[7], latitude: row[8], longitude: row[9],
    }));
  }

  buildSummary(data: any[]) {
    const total = data.length;
    const totalMale = data.reduce((s, r) => s + (Number(r.numberOfMaleStudents) || 0), 0);
    const totalFemale = data.reduce((s, r) => s + (Number(r.numberOfFemaleStudents) || 0), 0);
    const totalStudents = totalMale + totalFemale;
    this.summaryStats = { total, totalMale, totalFemale, totalStudents };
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

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/SBUExcelUpload`, formData)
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
        this.fetchAllSBU();
      });
  }

  deleteSBU(nameOfSchoolBusinessUnit: string, district: string) {
    Swal.fire({
      title: 'Are you sure?', icon: 'warning', showCancelButton: true,
      text: `Permanently delete: ${nameOfSchoolBusinessUnit} (${district}).`,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete it!',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http.delete(`${apiUrl}/api/beneficiary/DeleteSBU/${encodeURIComponent(nameOfSchoolBusinessUnit)}/${encodeURIComponent(district)}`)
        .pipe(catchError(err => { Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message }); return throwError(() => err); }))
        .subscribe(() => { Swal.fire({ icon: 'success', title: 'Deleted!', text: 'SBU record deleted.' }); this.fetchAllSBU(); });
    });
  }

  fetchAllSBU() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/sbu`)
      .pipe(catchError(err => { console.error(err); return throwError(() => err); }))
      .subscribe(data => {
        this.allSBU = data;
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
          btn.addEventListener('click', () => this.deleteSBU(row.nameOfSchoolBusinessUnit, row.district));
          cell.appendChild(btn);
        },
      },
    ];
    this.dataTable = $('#dtSBU').DataTable({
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