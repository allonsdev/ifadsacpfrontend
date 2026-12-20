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
  failedRecords: any[];
}

@Component({
  selector: 'employment-upload',
  templateUrl: 'employee.html',
})
export class EmploymentComponent implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allEmploymentRecords: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  editRecord: any = {
    nationalIdNumber: '',
    province: '', district: '', ward: '', nameOfVillage: '',
    firstName: '', surname: '', gender: '', yob: null,
    youthStatus: '', maritalStatus: '', contactNumber: '',
    genderOfHhh: '', pwDStatus: '', familySize: null,
    male: null, female: null, employer: '',
    typeOfEmployment: '', durationOfEmploymentWorkContract: '',
    mainServiceRendered: '', designation: '', annualIncomeUsd: null,
    haveYouReceivedAnyTrainingFromSacp: '', specifyTrainingMostBeneficial: '',
  };
  isEditing = false;
  editLoading = false;

  constructor(private http: HttpClient) {}

  ngOnInit() { this.fetchAllEmploymentRecords(); }
  ngAfterViewInit() {}

  buildSummary(data: any[]) {
    const total = data.length;
    const male = data.filter(r => (r.gender || '').toLowerCase().startsWith('m')).length;
    const female = data.filter(r => (r.gender || '').toLowerCase().startsWith('f')).length;
    const disabled = data.filter(r => (r.pwDStatus || r.disabilityStatus || '').toLowerCase() === 'yes').length;
    const youth = data.filter(r => (r.youthStatus || '').toLowerCase() === 'yes').length;
    const trained = data.filter(r => (r.haveYouReceivedAnyTrainingFromSacp || '').toLowerCase() === 'yes').length;
    const totalMale = data.reduce((s, r) => s + (Number(r.male) || 0), 0);
    const totalFemale = data.reduce((s, r) => s + (Number(r.female) || 0), 0);
    this.summaryStats = { total, male, female, disabled, youth, trained, totalMale, totalFemale };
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
    bootstrap.Modal.getInstance(document.getElementById('previewModal'))?.hide();
    setTimeout(() => {
      const el = document.getElementById('editModal');
      if (el) new bootstrap.Modal(el).show();
    }, 300);
  }

  saveEdit() {
    this.editLoading = true;
    this.http.put(
      `${apiUrl}/api/beneficiary/UpdateEmployment/${encodeURIComponent(this.editRecord.nationalIdNumber)}`,
      this.editRecord
    ).subscribe({
      next: () => {
        this.editLoading = false;
        bootstrap.Modal.getInstance(document.getElementById('editModal'))?.hide();
        Swal.fire({ icon: 'success', title: 'Updated', text: 'Employment record updated successfully.' });
        this.fetchAllEmploymentRecords();
      },
      error: (err) => {
        this.editLoading = false;
        Swal.fire({ icon: 'error', title: 'Update Failed', text: err.message });
      }
    });
  }

  onFileChange(evt: any) {
    const target: DataTransfer = <DataTransfer>evt.target;
    if (target.files.length !== 1) return;
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allEmploymentRecords = this.mapExcelToEmployment(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapExcelToEmployment(data: any[]): any[] {
    return data.slice(1).map(row => ({
      district: row[0], gender: row[1], ageGroup: row[2],
      disabilityStatus: row[3], pwdMale: row[4], pwdFemale: row[5],
      total: row[6], createdAt: row[7],
    }));
  }

  sendSelectedData() {
    if (!this.fileToUpload) {
      Swal.fire({ icon: 'error', title: 'No File Selected', text: 'Please select a file to upload.' });
      return;
    }
    const formData = new FormData();
    formData.append('file', this.fileToUpload, this.fileToUpload.name);

    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/EmploymentExcelUpload`, formData)
      .pipe(catchError(err => {
        Swal.fire({ icon: 'error', title: 'Upload Failed', text: err.message || 'Error uploading file.' });
        return throwError(() => err);
      }))
      .subscribe(response => {
        this.failedRecords = response.failedRecords ?? [];
        this.uploadSummary = {
          totalRecords: response.totalRecords ?? (response.inserted + response.updated + response.failed),
          inserted: response.inserted,
          updated: response.updated,
          failed: response.failed,
        };
        this.fetchAllEmploymentRecords();
      });
  }

  fetchAllEmploymentRecords() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/employee`)
      .pipe(catchError(err => { console.error('Failed to fetch Employment Records', err); return throwError(() => err); }))
      .subscribe(data => {
        this.allEmploymentRecords = data;
        this.buildSummary(data);
        if (!this.dataTable) { setTimeout(() => this.initializeDataTable(data), 1); }
        else { this.dataTable.clear().rows.add(data).draw(); }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) { console.error('No data available.'); return; }

    const columns: any[] = Object.keys(data[0]).map(key => ({
      data: key,
      title: key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()),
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
          btn.addEventListener('click', () => {
            Swal.fire({
              title: 'Are you sure?', icon: 'warning', showCancelButton: true,
              confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete it!'
            }).then(result => {
              if (!result.isConfirmed) return;
              this.http.delete(`${apiUrl}/vwBeneficiaries/${row.id}`).subscribe({
                next: () => { this.fetchAllEmploymentRecords(); Swal.fire({ icon: 'success', title: 'Deleted', text: 'Record deleted.' }); },
                error: () => Swal.fire({ icon: 'error', title: 'Error', text: 'Error deleting record.' })
              });
            });
          });
          cell.appendChild(btn);
        },
      },
    ];

    this.dataTable = $('#dtEmployment').DataTable({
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