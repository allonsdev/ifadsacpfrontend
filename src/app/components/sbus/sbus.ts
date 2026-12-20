import { Component, OnInit } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import Swal from 'sweetalert2';
const apiUrl = environment.apiUrl;

export class SchoolBusinessUnit {
  id: number = 0;
  name: string = '';
  province: string = '';
  district: string = '';
  ward: string = '';
  village: string = '';
  latitude: number | null = null;
  longitude: number | null = null;
  numberOfHouseholds: number | null = null;
  numberOfIndividuals: number | null = null;
  men: number | null = null;
  women: number | null = null;
  youth: number | null = null;

  isValid(): boolean {
    return this.name !== '' &&
      this.province !== '' &&
      this.district !== '' &&
      this.ward !== '' &&
      this.village !== '' &&
      this.latitude !== null &&
      this.longitude !== null &&
      this.numberOfHouseholds !== null &&
      this.numberOfIndividuals !== null &&
      this.men !== null &&
      this.women !== null &&
      this.youth !== null;
  }

  clear(): void {
    this.id = 0;
    this.name = '';
    this.province = '';
    this.district = '';
    this.ward = '';
    this.village = '';
    this.latitude = null;
    this.longitude = null;
    this.numberOfHouseholds = null;
    this.numberOfIndividuals = null;
    this.men = null;
    this.women = null;
    this.youth = null;
  }
}

@Component({
  selector: 'app-sbus',
  templateUrl: './sbus.html'
})
export class SbusComponent implements OnInit {
  currentUser: any;

  // ---- list state ----
  sbus: SchoolBusinessUnit[] = [];

  // ---- modal/form state ----
  sbu: SchoolBusinessUnit = new SchoolBusinessUnit();

  filteredDistricts: any[] = [];
  districts: any[] = [];
  provinces: any[] = [];
  wards: any[] = [];
  filteredWards: any[] = [];

  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    var data = localStorage.getItem('currentUser');
    this.currentUser = data ? JSON.parse(data) : null;
    this.getAllParameters();
    this.getAllSchoolBusinessUnits();
  }

  // ===================== LIST =====================

  getAllSchoolBusinessUnits(): void {
    this.http.get<SchoolBusinessUnit[]>(`${apiUrl}/BusinessUnit/GetAllSBU`).subscribe(
      (response) => {
        this.sbus = response;
      },
      (error) => {
        console.error("Error occurred:", error);
      }
    );
  }

  openAddModal(): void {
    this.sbu = new SchoolBusinessUnit();
    this.filteredDistricts = [];
    this.filteredWards = [];
  }

  openEditModal(sbu: SchoolBusinessUnit): void {
    this.sbu = Object.assign(new SchoolBusinessUnit(), sbu);

    const provinceId = this.provinces.find((p) => p.Name === this.sbu.province)?.Id;
    this.filteredDistricts = this.districts.filter((d: { ProvinceId: any; }) => d.ProvinceId == provinceId);

    const districtId = this.districts.find((d) => d.Name === this.sbu.district)?.Id;
    this.filteredWards = this.wards.filter((w: { DistrictId: any; }) => w.DistrictId == districtId);
  }

  deleteSchoolBusinessUnit(id: number): void {
    Swal.fire({
      title: "Are you sure?",
      text: "This record will be permanently deleted.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete it",
      cancelButtonText: "Cancel"
    }).then((result) => {
      if (result.isConfirmed) {
        this.http.delete<any>(`${apiUrl}/BusinessUnit/DeleteSBU/${id}`).subscribe(
          () => {
            this.getAllSchoolBusinessUnits();
            Swal.fire({
              icon: "success",
              title: "School Business Unit",
              text: "Record Deleted Successfully",
            });
          },
          (error) => {
            Swal.fire({
              icon: "error",
              title: "School Business Unit",
              text: "Error deleting record",
            });
          }
        );
      }
    });
  }

  // ===================== MODAL / FORM =====================

  onProvinceSelect(event: any) {
    const id = this.provinces.find((province) => province.Name === event.target.value)?.Id;
    this.filteredDistricts = this.districts.filter((d: { ProvinceId: any; }) => d.ProvinceId == id);
  }

  onDistrictSelect(event: any) {
    const id = this.districts.find((district) => district.Name === event.target.value)?.Id;
    this.filteredWards = this.wards.filter((d: { DistrictId: any; }) => d.DistrictId == id);
  }

  createSchoolBusinessUnit(): void {
    if (!this.sbu.isValid()) {
      Swal.fire({
        icon: "success",
        title: "School Business Units",
        text: "Please fill out all required fields.",
      });
      return;
    }

    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    this.http.post<any>(`${apiUrl}/BusinessUnit/AddSBU`, this.sbu, { headers }).subscribe(
      (response) => {
        this.getAllSchoolBusinessUnits();
        this.sbu.clear();
        Swal.fire({
          icon: "success",
          title: "School Business Unit",
          text: "Record Saved Successfully",
        });
      },
      (error) => {
        Swal.fire({
          icon: "error",
          title: "School Business Unit",
          text: `${error.error && error.error}`,
        });
      }
    );
  }

  updateSchoolBusinessUnit(): void {
    if (this.sbu.id == 0 ||
      this.sbu.name === '' ||
      this.sbu.province === '' ||
      this.sbu.district === '' ||
      this.sbu.ward === '' ||
      this.sbu.village === '' ||
      this.sbu.latitude === null ||
      this.sbu.longitude === null ||
      this.sbu.numberOfHouseholds === null ||
      this.sbu.numberOfIndividuals === null ||
      this.sbu.men === null ||
      this.sbu.women === null ||
      this.sbu.youth === null) {
      Swal.fire({
        icon: "success",
        title: "School Business Units",
        text: "Please fill out all required fields.",
      });
      return;
    }
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    this.http.put<any>(`${apiUrl}/BusinessUnit/UpdateSBU/${this.sbu.id}`, this.sbu, { headers }).subscribe(
      (response) => {
        this.getAllSchoolBusinessUnits();
        Swal.fire({
          icon: "success",
          title: "School Business Unit",
          text: "Record Saved Successfully",
        });
      },
      (error) => {
        Swal.fire({
          icon: "error",
          title: "School Business Unit",
          text: "Error saving record",
        });
      }
    );
  }

  // ===================== LOOKUPS =====================

  getAllParameters(): void {
    this.http.get(`${apiUrl}/Parameter/luDistricts`)
      .subscribe(
        (response: any) => {
          this.districts = JSON.parse(response);
        },
        (error) => {
          console.error("Error occurred:", error);
        }
      );
    this.http.get(`${apiUrl}/Parameter/luProvinces`)
      .subscribe(
        (response: any) => {
          this.provinces = JSON.parse(response);
        },
        (error) => {
          console.error("Error occurred:", error);
        }
      );
    this.http.get(`${apiUrl}/Parameter/luWards`)
      .subscribe(
        (response: any) => {
          this.wards = JSON.parse(response);
        },
        (error) => {
          console.error("Error occurred:", error);
        }
      );
  }

}