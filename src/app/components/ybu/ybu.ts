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
  message: string;
  totalRecords: number;
  inserted: number;
  updated: number;
  failed: number;
  failedRows: any[];
}

@Component({
  selector: 'ybu-upload',
  templateUrl: './ybu.html',
})
export class YBUComponent implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allYBU: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  constructor(private http: HttpClient) {}
  ngOnInit() { this.fetchAllYBU(); }
  ngAfterViewInit() {}

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allYBU = this.mapExcelToYBU(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapExcelToYBU(data: any[]): any[] {
    return data.slice(1).map(row => ({
      hhdIdentifierNo: row[0], province: row[1], district: row[2], ward: row[3],
      village: row[4], name: row[5], surname: row[6], sex: row[7], age: row[8],
      dateOfBirth: row[9], idNumber: row[10], contactNumber: row[11],
      maritalStatus: row[12], disability: row[13], householdHeadSex: row[14],
      vbuLandSize: row[15], areaUnderProduction: row[16], isVbuMember: row[17],
      vbuName: row[18], leadershipPosition: row[19], specifyPosition: row[20],
    }));
  }

  buildSummary(data: any[]) {
    const total = data.length;
    const male = data.filter(r => (r.sex || '').toLowerCase().startsWith('m')).length;
    const female = data.filter(r => (r.sex || '').toLowerCase().startsWith('f')).length;
    const disabled = data.filter(r => (r.disability || '').toLowerCase() === 'yes').length;
    const leaders = data.filter(r => (r.leadershipPosition || '').toLowerCase() === 'yes').length;
    this.summaryStats = { total, male, female, disabled, leaders };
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

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/YBUExcelUpload`, formData)
      .pipe(catchError(err => {
        Swal.fire({ icon: 'error', title: 'Upload Failed', text: err.message || 'Error uploading file.' });
        return throwError(() => err);
      }))
      .subscribe(response => {
        this.failedRecords = response.failedRows ?? [];
        this.uploadSummary = {
          totalRecords: response.totalRecords ?? (response.inserted + response.updated + response.failed),
          inserted: response.inserted,
          updated: response.updated,
          failed: response.failed,
        };
        this.fetchAllYBU();
      });
  }

  deleteYBU(hhdIdentifierNo: string, idNumber: string) {
    Swal.fire({
      title: 'Are you sure?', icon: 'warning', showCancelButton: true,
      text: `Permanently delete YBU member ID: ${idNumber}.`,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete it!',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http.delete(`${apiUrl}/api/beneficiary/DeleteYBU/${encodeURIComponent(hhdIdentifierNo)}/${encodeURIComponent(idNumber)}`)
        .pipe(catchError(err => { Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message }); return throwError(() => err); }))
        .subscribe(() => { Swal.fire({ icon: 'success', title: 'Deleted!', text: 'YBU member deleted.' }); this.fetchAllYBU(); });
    });
  }

  fetchAllYBU() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/GetAllYBUMembers`)
      .pipe(catchError(err => { console.error(err); return throwError(() => err); }))
      .subscribe(data => {
        this.allYBU = data;
        this.buildSummary(data);
        if (!this.dataTable) { setTimeout(() => this.initializeDataTable(data), 1); }
        else { this.dataTable.clear().rows.add(data).draw(); }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) return;
    const columns: any[] = Object.keys(data[0]).map(key => ({
      data: key, title: key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()),
    }));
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
          btn.addEventListener('click', () => this.deleteYBU(row.hhdIdentifierNo, row.idNumber));
          cell.appendChild(btn);
        },
      },
    ];
    this.dataTable = $('#dtYBUMembers').DataTable({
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