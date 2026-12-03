import { Component, computed, inject, signal } from '@angular/core';
import { Booking, BookingStatus} from '../booking';
import { Chef } from '../models/chef';
import { BookingService } from '../services/booking.service';
import { ChefService } from '../services/chef.service';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';


@Component({
  selector: 'app-bookings',
  imports: [ReactiveFormsModule],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.css',
})
export class BookingsComponent {

  private readonly chefService = inject(ChefService);
  private readonly bookingService = inject(BookingService);

  readonly chefs = signal<Chef[]>([]);
  readonly searchText = signal('');
  readonly selectedCuisine = signal('');
  readonly sortOrder = signal('default');


  readonly filteredChefs = computed(() => {
    const searchText = this.searchText().trim().toLowerCase();
    const cuisine = this.selectedCuisine();
    const sortOrder = this.sortOrder();

    const result = this.chefs().filter((chef) => {
      const matchesName = chef.name.toLowerCase().includes(searchText);
      const matchesCuisine = cuisine === '' || chef.cuisine === cuisine;

      return matchesName && matchesCuisine;
    });

    if (sortOrder === 'asc') {
      return result.sort((a, b) => a.daily_rate - b.daily_rate);
    }

    if (sortOrder === 'desc') {
      return result.sort((a, b) => b.daily_rate - a.daily_rate);
    }

    return result;
  });

  readonly selectedChef = signal<Chef | null>(null);
  readonly days = signal(1);

  readonly totalPrice = computed(() => {
    const chef = this.selectedChef();
    const days = this.days();

    if (!chef || !Number.isInteger(days) || days < 1) {
      return null;
    }

    return chef.base_fee + chef.daily_rate * days;
  });

  readonly bookings = signal<(Booking & { id: string })[]>([]);
  readonly loadingBookings = signal(true);
  readonly bookingsError = signal('');
  readonly saving = signal(false);
  readonly saveSuccess = signal('');
  readonly saveError = signal('');
  readonly statusFilter = signal('all');
  readonly bookingActionInProgress = signal(false);
  readonly bookingActionMessage = signal('');
  readonly bookingActionError = signal('');

  readonly bookingStatuses = [
    { value: 'pending', label: 'Függőben' },
    { value: 'confirmed', label: 'Megerősítve' },
    { value: 'cancelled', label: 'Lemondva' },
  ] as const;

  readonly filteredBookings = computed(() => {
    const filter = this.statusFilter();

    return this.bookings().filter((booking) => {
      const status = booking.status ?? 'pending';
      return filter === 'all' || status === filter;
    });
  });
    readonly editingBooking = signal<(Booking & { id: string }) | null>(null);

  readonly editForm = new FormGroup({
    days: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(30),
      (control) => Number.isInteger(control.value) ? null : { wholeDays: true },
    ]),
    status: new FormControl<BookingStatus>('pending', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  constructor() {
    this.chefService.getChefs().subscribe((data) => {
      this.chefs.set(data);
    });

    this.loadBookings();
  }

  berel(chef: Chef): void {
    if (this.saving()) {
      return;
    }

    this.selectedChef.set(chef);
    this.days.set(1);
    this.saveSuccess.set('');
    this.saveError.set('');
  }

  saveBooking(): void {
    const chef = this.selectedChef();
    const totalPrice = this.totalPrice();

    if (!chef || totalPrice === null || this.saving()) {
      return;
    }

        const booking: Booking = {
      chefId: chef.id,
      chefName: chef.name,
      days: this.days(),
      baseFee: chef.base_fee,
      dailyRate: chef.daily_rate,
      totalPrice,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    this.saving.set(true);
    this.saveSuccess.set('');
    this.saveError.set('');

    this.bookingService.saveBooking(booking).subscribe({
      next: () => {
        this.saving.set(false);
        this.selectedChef.set(null);
        this.saveSuccess.set(`A foglalás mentve: ${booking.chefName}.`);
        this.loadBookings();
      },
      error: () => {
        this.saving.set(false);
        this.saveError.set('A foglalást nem sikerült menteni. Próbáld újra.');
      },
    });
  }
      startEditing(booking: Booking & { id: string }): void {
    this.bookingActionMessage.set('');
    this.bookingActionError.set('');
    this.editForm.reset({
      days: booking.days,
      status: booking.status ?? 'pending',
    });
    this.editingBooking.set(booking);
  }

  cancelEditing(): void {
    this.editingBooking.set(null);
    this.bookingActionError.set('');
  }

  saveBookingEdit(): void {
    const booking = this.editingBooking();

    if (!booking || this.bookingActionInProgress()) {
      return;
    }

    this.editForm.markAllAsTouched();
    const { days, status } = this.editForm.getRawValue();

    if (this.editForm.invalid || days === null) {
      return;
    }

    const chef = this.chefs().find((item) => item.id === booking.chefId);
    const baseFee = booking.baseFee ?? chef?.base_fee;
    const dailyRate = booking.dailyRate ?? chef?.daily_rate;

    if (baseFee === undefined || dailyRate === undefined) {
      this.bookingActionError.set('A foglalás díjai nem érhetők el.');
      return;
    }

    this.updateBooking(
      booking.id,
      { days, status, baseFee, dailyRate, totalPrice: baseFee + dailyRate * days },
      'A foglalás módosításai elmentve.',
    );
  }

  deleteBooking(booking: Booking & { id: string }): void {
    if (this.bookingActionInProgress()) {
      return;
    }

    if (!confirm(`Biztosan törlöd ezt a foglalást? ${booking.chefName}, ${booking.days} nap.`)) {
      return;
    }

    this.bookingActionMessage.set('');
    this.bookingActionError.set('');
    this.bookingActionInProgress.set(true);

    this.bookingService.deleteBooking(booking.id).subscribe({
      next: () => {
        this.bookingActionInProgress.set(false);
        this.bookingActionMessage.set('A foglalás törölve.');
        this.loadBookings();
      },
      error: () => {
        this.bookingActionInProgress.set(false);
        this.bookingActionError.set('A törlés nem sikerült.');
      },
    });
  }

  private updateBooking(id: string, changes: Partial<Booking>, message: string): void {
    if (this.bookingActionInProgress()) {
      return;
    }

    this.bookingActionMessage.set('');
    this.bookingActionError.set('');
    this.bookingActionInProgress.set(true);

    this.bookingService.updateBooking(id, changes).subscribe({
      next: () => {
        this.bookingActionInProgress.set(false);
        this.bookingActionMessage.set(message);
        this.editingBooking.set(null);
        this.loadBookings();
      },
      error: () => {
        this.bookingActionInProgress.set(false);
        this.bookingActionError.set('A módosítás mentése nem sikerült.');
      },
    });
  }

  private loadBookings(): void {
    this.loadingBookings.set(true);
    this.bookingsError.set('');

    this.bookingService.getBookings().subscribe({
      next: (data) => {
        const bookings = Object.entries(data ?? {}).map(([id, booking]) => ({
          ...booking,
          id,
        }));

        this.bookings.set(bookings);
        this.loadingBookings.set(false);
      },
      error: () => {
        this.bookingsError.set('A foglalásokat nem sikerült betölteni.');
        this.loadingBookings.set(false);
      },
    });
  }
}