using FluentValidation;
using Store.Application.Orders.Requests;
using Store.Domain.Enums;

namespace Store.Application.Orders.Validators;

/// <summary>The target must be a status name, any letter case (research R11). Whether the move is allowed is checked on the order.</summary>
public sealed class ChangeOrderStatusRequestValidator : AbstractValidator<ChangeOrderStatusRequest>
{
    public ChangeOrderStatusRequestValidator()
    {
        RuleFor(request => request.Status)
            .NotEmpty()
            .IsEnumName(typeof(OrderStatus), caseSensitive: false)
            .WithMessage("Status must be one of: Pending, Confirmed, Shipped, Delivered, Cancelled.");
    }
}
