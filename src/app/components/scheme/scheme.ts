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
  selector: 'irrigation-upload',
  templateUrl: 'scheme.html',
})
export class IrrigationSchemesComponent implements OnInit, AfterViewInit {
  fileToUpload: File | null = null;
  failedRecords: any[] = [];
  uploadSummary: any = null;
  allIrrigationSchemes: any[] = [];
  summaryStats: any = null;
  selectedRecord: any = null;
  dataTable: any;

  // Fields match backend UpdateIrrigation endpoint exactly
  editRecord: any = {
    householdIdentifier: '',
    irrigationScheme: '',
    province: '',
    district: '',
    ward: '',
    firstName: '',
    surname: '',
    genderOfRegisteredPerson: '',
    yearOfBirth: null,
    youthStatus: '',
    maritalStatus: '',
    contactNumber: '',
    genderOfHouseholdHead: '',
    pwD: '',
    familySize: null,
    male: null,
    female: null,
    imcPosition: '',
    leadershipPosition: '',
    nameOfChairperson: '',
    contactNumberOfChairperson: '',
  };
  isEditing = false;
  editLoading = false;

  constructor(private http: HttpClient) {}
  ngOnInit() { this.fetchAllIrrigationSchemes(); }
  ngAfterViewInit() {}

  buildSummary(data: any[]) {
    if (!data || data.length === 0) {
      this.summaryStats = { total: 0, male: 0, female: 0, disabled: 0, youth: 0, leaders: 0, maleHH: 0, femaleHH: 0 };
      return;
    }

    const total = data.length;

    // Gender of registered person — field may be genderOfRegisteredPerson or firstName/sex
    const male = data.filter(r =>
      (r.genderOfRegisteredPerson || r.sex || r.gender || '').toLowerCase().startsWith('m')
    ).length;
    const female = data.filter(r =>
      (r.genderOfRegisteredPerson || r.sex || r.gender || '').toLowerCase().startsWith('f')
    ).length;

    // Disability — field is pwD (from backend) or disabilityStatus
    const disabled = data.filter(r =>
      (r.pwD || r.pwdStatus || r.disabilityStatus || '').toLowerCase() === 'yes'
    ).length;

    // Youth
    const youth = data.filter(r =>
      (r.youthStatus || '').toLowerCase() === 'yes'
    ).length;

    // Leaders — leadershipPosition is not empty/No
    const leaders = data.filter(r =>
      r.leadershipPosition &&
      (r.leadershipPosition + '').trim() !== '' &&
      (r.leadershipPosition + '').toLowerCase() !== 'no' &&
      (r.leadershipPosition + '').toLowerCase() !== 'n/a'
    ).length;

    // Household member totals (numeric columns)
    const maleHH = data.reduce((s, r) => s + (Number(r.male) || 0), 0);
    const femaleHH = data.reduce((s, r) => s + (Number(r.female) || 0), 0);

    this.summaryStats = { total, male, female, disabled, youth, leaders, maleHH, femaleHH };
  }

  openPreview(record: any) {
    this.selectedRecord = record;
    setTimeout(() => {
      const el = document.getElementById('irrigationPreviewModal');
      if (el) new bootstrap.Modal(el).show();
    }, 0);
  }

  openEdit(record: any) {
    this.isEditing = true;
    // Map API response fields into editRecord — handle both camelCase variants
    this.editRecord = {
      householdIdentifier:         record.householdIdentifier      || record.householdIdentifierNumber || '',
      irrigationScheme:            record.irrigationScheme         || record.irrigationSchemes         || '',
      province:                    record.province                 || '',
      district:                    record.district                 || '',
      ward:                        record.ward                     || '',
      firstName:                   record.firstName                || record.name                      || '',
      surname:                     record.surname                  || '',
      genderOfRegisteredPerson:    record.genderOfRegisteredPerson || record.sex                       || record.gender || '',
      yearOfBirth:                 record.yearOfBirth              || record.yob                       || null,
      youthStatus:                 record.youthStatus              || '',
      maritalStatus:               record.maritalStatus            || '',
      contactNumber:               record.contactNumber            || '',
      genderOfHouseholdHead:       record.genderOfHouseholdHead    || record.sexOfHousehold            || '',
      pwD:                         record.pwD                      || record.pwdStatus                 || record.disabilityStatus || '',
      familySize:                  record.familySize               || null,
      male:                        record.male                     || null,
      female:                      record.female                   || null,
      imcPosition:                 record.imcPosition              || '',
      leadershipPosition:          record.leadershipPosition       || '',
      nameOfChairperson:           record.nameOfChairperson        || record.chairperson               || '',
      contactNumberOfChairperson:  record.contactNumberOfChairperson || record.contact                 || '',
    };
    bootstrap.Modal.getInstance(document.getElementById('irrigationPreviewModal'))?.hide();
    setTimeout(() => {
      const el = document.getElementById('irrigationEditModal');
      if (el) new bootstrap.Modal(el).show();
    }, 300);
  }

  saveEdit() {
    this.editLoading = true;
    this.http.put(
      `${apiUrl}/api/beneficiary/UpdateIrrigation/${encodeURIComponent(this.editRecord.householdIdentifier)}/${encodeURIComponent(this.editRecord.irrigationScheme)}`,
      this.editRecord
    ).subscribe({
      next: () => {
        this.editLoading = false;
        bootstrap.Modal.getInstance(document.getElementById('irrigationEditModal'))?.hide();
        Swal.fire({ icon: 'success', title: 'Updated', text: 'Irrigation scheme record updated successfully.' });
        this.fetchAllIrrigationSchemes();
      },
      error: (err) => {
        this.editLoading = false;
        Swal.fire({ icon: 'error', title: 'Update Failed', text: err.error?.message || err.message });
      }
    });
  }

  deleteRecord(id: number) {
    Swal.fire({
      title: 'Are you sure?', icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#d33', cancelButtonColor: '#3085d6', confirmButtonText: 'Yes, delete it!'
    }).then(result => {
      if (!result.isConfirmed) return;
      this.http.delete(`${apiUrl}/api/irrigation/${id}`).subscribe({
        next: () => { Swal.fire('Deleted!', 'Record removed.', 'success'); this.fetchAllIrrigationSchemes(); },
        error: () => Swal.fire('Error', 'Delete failed.', 'error'),
      });
    });
  }

  onFileChange(evt: any) {
    const target: DataTransfer = evt.target;
    if (target.files.length !== 1) { Swal.fire('Error', 'Only one file allowed', 'error'); return; }
    this.fileToUpload = target.files[0];
    const reader: FileReader = new FileReader();
    reader.onload = (e: any) => {
      const wb: XLSX.WorkBook = XLSX.read(e.target.result, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      this.allIrrigationSchemes = this.mapExcelToIrrigation(XLSX.utils.sheet_to_json(ws, { header: 1 }));
    };
    reader.readAsBinaryString(this.fileToUpload);
  }

  mapExcelToIrrigation(data: any[]): any[] {
    return data.slice(1).map((row: any) => ({
      householdIdentifier: row[0], province: row[1], district: row[2],
      ward: row[3], village: row[4], firstName: row[5], surname: row[6],
      genderOfRegisteredPerson: row[7], yearOfBirth: row[8], youthStatus: row[9],
      maritalStatus: row[10], contactNumber: row[11], genderOfHouseholdHead: row[12],
      pwD: row[13], familySize: row[14], male: row[15], female: row[16],
      imcPosition: row[17], leadershipPosition: row[18],
      nameOfChairperson: row[19], contactNumberOfChairperson: row[20],
      irrigationScheme: row[21],
    }));
  }

  sendSelectedData() {
    if (!this.fileToUpload) { Swal.fire('Error', 'Select a file first', 'error'); return; }
    const formData = new FormData();
    formData.append('file', this.fileToUpload);
    this.http.post<UploadResponse>(`${apiUrl}/api/beneficiary/IrrigationExcelUpload`, formData)
      .pipe(catchError(err => { Swal.fire('Error', err.message, 'error'); return throwError(() => err); }))
      .subscribe(res => {
        this.failedRecords = res.failedRecords ?? [];
        this.uploadSummary = {
          totalRecords: res.totalRecords ?? (res.inserted + res.updated + res.failed),
          inserted: res.inserted, updated: res.updated, failed: res.failed,
        };
        this.fetchAllIrrigationSchemes();
      });
  }

  fetchAllIrrigationSchemes() {
    this.http.get<any[]>(`${apiUrl}/api/beneficiary/irrigation`)
      .pipe(catchError(err => { console.error(err); return throwError(() => err); }))
      .subscribe(data => {
        this.allIrrigationSchemes = data;
        this.buildSummary(data);
        if (!this.dataTable) { setTimeout(() => this.initializeDataTable(data), 1); }
        else { this.dataTable.clear().rows.add(data).draw(); }
      });
  }

  private initializeDataTable(data: any[]) {
    if (!data || data.length === 0) return;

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
          btn.addEventListener('click', () => this.deleteRecord(row.id));
          cell.appendChild(btn);
        },
      },
    ];

    this.dataTable = $('#dtIrrigationSchemes').DataTable({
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