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
  selector: 'roaduser-upload',
  templateUrl: './roaduser.html',
})
export class RoadUsersComponent implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allRoadUsers: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  editRecord: any = {
    province: '', district: '', ward: '', firstName: '', surname: '',
    nationalIdNumber: '', genderOfHhh: '', yob: null, youthStatus: '',
    maritalStatus: '', pwdStatus: '', numberOfHouseholdMembers: null,
    male: null, female: null,
    nameOfPlaceWhereTheRoadWasRehabilitated: '', contactNumber: ''
  };
  isEditing = false;
  editLoading = false;

  constructor(private http: HttpClient) {}
  ngOnInit() { this.fetchAllRoadUsers(); }
  ngAfterViewInit() {}

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allRoadUsers = this.mapExcelToRoadUsers(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapExcelToRoadUsers(data: any[]): any[] {
    return data.slice(1).map(row => ({
      province: row[0], district: row[1], ward: row[2],
      firstName: row[3], surname: row[4], nationalIdNumber: row[5],
      genderOfHhh: row[6], yob: row[7], youthStatus: row[8],
      maritalStatus: row[9], pwdStatus: row[10], numberOfHouseholdMembers: row[11],
      male: row[12], female: row[13],
      nameOfPlaceWhereTheRoadWasRehabilitated: row[14], contactNumber: row[15],
    }));
  }

  buildSummary(data: any[]) {
    const total = data.length;
    const male = data.filter(r => (r.genderOfHhh || '').toLowerCase().startsWith('m')).length;
    const female = data.filter(r => (r.genderOfHhh || '').toLowerCase().startsWith('f')).length;
    const disabled = data.filter(r => (r.pwdStatus || '').toLowerCase() === 'yes').length;
    const youth = data.filter(r => (r.youthStatus || '').toLowerCase() === 'yes').length;
    const totalMaleHH = data.reduce((s, r) => s + (Number(r.male) || 0), 0);
    const totalFemaleHH = data.reduce((s, r) => s + (Number(r.female) || 0), 0);
    this.summaryStats = { total, male, female, disabled, youth, totalMaleHH, totalFemaleHH };
  }

  openPreview(record: any) {
    this.selectedRecord = record;
    setTimeout(() => {
      const el = document.getElementById('previewModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  openEdit(record: any) {
    this.isEditing = true;
    this.editRecord = { ...record };
    // close preview if open, then open edit
    bootstrap.Modal.getInstance(document.getElementById('previewModal'))?.hide();
    setTimeout(() => {
      const el = document.getElementById('editModal');
      if (el) new bootstrap.Modal(el).show();
    }, 300);
  }

  saveEdit() {
    this.editLoading = true;
    this.http.put(
      `${apiUrl}/api/beneficiary/UpdateRoadUser/${encodeURIComponent(this.editRecord.nationalIdNumber)}`,
      this.editRecord
    ).subscribe({
      next: () => {
        this.editLoading = false;
        bootstrap.Modal.getInstance(document.getElementById('editModal'))?.hide();
        Swal.fire({ icon: 'success', title: 'Updated', text: 'Road user updated successfully.' });
        this.fetchAllRoadUsers();
      },
      error: (err) => {
        this.editLoading = false;
        Swal.fire({ icon: 'error', title: 'Update Failed', text: err.message });
      }
    });
  }

  sendSelectedData() {
    if (!this.fileToUpload) {
      Swal.fire({ icon: 'error', title: 'No File Selected', text: 'Please select a file to upload.' });
      return;
    }
    const formData = new FormData();
    formData.append('file', this.fileToUpload, this.fileToUpload.name);

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/RoadUsersExcelUpload`, formData)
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
        this.fetchAllRoadUsers();
      });
  }

  deleteRoadUser(nationalIdNumber: string, firstName: string, surname: string) {
    Swal.fire({
      title: 'Are you sure?', icon: 'warning', showCancelButton: true,
      text: `Permanently delete: ${firstName} ${surname} (ID: ${nationalIdNumber}).`,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete it!',
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http.delete(`${apiUrl}/api/beneficiary/DeleteRoadUser/${encodeURIComponent(nationalIdNumber)}`)
        .pipe(catchError(err => { Swal.fire({ icon: 'error', title: 'Delete Failed', text: err.message }); return throwError(() => err); }))
        .subscribe(() => { Swal.fire({ icon: 'success', title: 'Deleted!', text: 'Road user deleted.' }); this.fetchAllRoadUsers(); });
    });
  }

  fetchAllRoadUsers() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/roaduser`)
      .pipe(catchError(err => { console.error(err); return throwError(() => err); }))
      .subscribe(data => {
        this.allRoadUsers = data;
        this.buildSummary(data);
        if (!this.dataTable) { setTimeout(() => this.initializeDataTable(data), 1); }
        else { this.dataTable.clear().rows.add(data).draw(); }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) return;
    const columns: any[] = Object.keys(data[0]).map(key => ({
      data: key, title: key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())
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
        data: null, title: 'Edit', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-outline-secondary me-1';
          btn.innerHTML = '<i class="fa fa-pencil"></i>';
          btn.addEventListener('click', () => this.openEdit(row));
          cell.appendChild(btn);
        },
      },
      {
        data: null, title: 'Delete', defaultContent: '',
        createdCell: (cell: any, _: any, row: any) => {
          const btn = document.createElement('button');
          btn.className = 'btn btn-sm btn-danger';
          btn.innerHTML = '<i class="fa fa-trash"></i>';
          btn.addEventListener('click', () => this.deleteRoadUser(row.nationalIdNumber, row.firstName, row.surname));
          cell.appendChild(btn);
        },
      },
    ];
    this.dataTable = $('#dtRoadUsers').DataTable({
      processing: true, pagingType: 'full_numbers', pageLength: 10,
      data, columns: [...actionCols, ...columns], dom: 'BfrtipP',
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